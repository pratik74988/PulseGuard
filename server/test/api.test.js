import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  createServiceSchema,
  updateServiceSchema,
  updateIncidentSchema,
} from '../src/validators/schemas.js';
import { validateObjectId } from '../src/middleware/validate.js';
import { executePing } from '../src/services/pingService.js';
import { reconcileIncident } from '../src/controllers/checkController.js';

function createMockRes() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    },
  };
}

describe('Service & Incident Zod validation', () => {
  it('accepts a valid service payload with defaults', () => {
    const result = createServiceSchema.safeParse({
      name: 'Auth Service',
      url: 'https://example.com/health',
    });
    assert.equal(result.success, true);
    assert.equal(result.data.environment, 'Production');
    assert.equal(result.data.expectedStatus, 200);
  });

  it('rejects non-HTTP URLs and out-of-range expectedStatus', () => {
    const badUrl = createServiceSchema.safeParse({
      name: 'FTP Endpoint',
      url: 'ftp://example.com/health',
      expectedStatus: 200,
    });
    assert.equal(badUrl.success, false);

    const badStatus = createServiceSchema.safeParse({
      name: 'Bad Status API',
      url: 'https://example.com/health',
      expectedStatus: 700,
    });
    assert.equal(badStatus.success, false);
  });

  it('rejects empty update payloads', () => {
    const result = updateServiceSchema.safeParse({});
    assert.equal(result.success, false);
  });

  it('validates incident timeline update payload', () => {
    const valid = updateIncidentSchema.safeParse({
      message: 'Identified connection pool exhaustion on primary DB.',
      status: 'Identified',
    });
    assert.equal(valid.success, true);

    const missingMessage = updateIncidentSchema.safeParse({
      message: '   ',
      status: 'Resolved',
    });
    assert.equal(missingMessage.success, false);
  });
});

describe('validateObjectId middleware', () => {
  it('returns 400 JSON envelope for malformed ObjectId', () => {
    const middleware = validateObjectId('id');
    const req = { params: { id: 'not-an-object-id' } };
    const res = createMockRes();
    let nextCalled = false;

    middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.success, false);
    assert.match(res.payload.message, /Invalid id format/i);
  });

  it('calls next() for valid ObjectId', () => {
    const middleware = validateObjectId('id');
    const req = { params: { id: new mongoose.Types.ObjectId().toString() } };
    const res = createMockRes();
    let nextCalled = false;

    middleware(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
  });
});

describe('pingService network & timeout handling', () => {
  it('marks check successful when HTTP status matches expectedStatus', async () => {
    const mockClient = { get: async () => ({ status: 200 }) };
    const res = await executePing('https://example.com/ok', 200, { httpClient: mockClient });
    assert.equal(res.isSuccess, true);
    assert.equal(res.statusCode, 200);
    assert.equal(res.errorMessage, null);
    assert.equal(typeof res.responseTimeMs, 'number');
  });

  it('records status mismatch without throwing', async () => {
    const mockClient = { get: async () => ({ status: 503 }) };
    const res = await executePing('https://example.com/fail', 200, { httpClient: mockClient });
    assert.equal(res.isSuccess, false);
    assert.equal(res.statusCode, 503);
    assert.match(res.errorMessage, /Expected HTTP 200 but received HTTP 503/);
  });

  it('handles ECONNABORTED timeout cleanly', async () => {
    const mockClient = {
      get: async () => {
        const err = new Error('timeout of 5000ms exceeded');
        err.code = 'ECONNABORTED';
        throw err;
      },
    };
    const res = await executePing('https://example.com/slow', 200, {
      httpClient: mockClient,
      timeoutMs: 5000,
    });
    assert.equal(res.isSuccess, false);
    assert.equal(res.statusCode, null);
    assert.match(res.errorMessage, /timed out after 5000ms/i);
  });
});

describe('Auto-incident creation & resolution lifecycle', () => {
  it('creates an Investigating incident on first failure', async () => {
    let createdDoc = null;
    const MockIncidentModel = {
      findOne: () => ({ sort: async () => null }),
      create: async (doc) => {
        createdDoc = { ...doc, _id: new mongoose.Types.ObjectId() };
        return createdDoc;
      },
    };

    const service = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Orders API',
      environment: 'Production',
    };
    const check = {
      isSuccess: false,
      statusCode: 500,
      responseTimeMs: 320,
      errorMessage: 'Expected HTTP 200 but received HTTP 500',
      checkedAt: new Date(),
    };

    const { incident, incidentAction } = await reconcileIncident(service, check, MockIncidentModel);
    assert.equal(incidentAction, 'created');
    assert.equal(incident.status, 'Investigating');
    assert.equal(incident.severity, 'SEV-1');
    assert.equal(incident.title, 'Orders API health check failed');
    assert.equal(incident.updates.length, 1);
  });

  it('does not create duplicate open incident on repeated failure', async () => {
    let createCalled = false;
    const existing = {
      _id: new mongoose.Types.ObjectId(),
      status: 'Investigating',
      updates: [],
      save: async () => {},
    };
    const MockIncidentModel = {
      findOne: () => ({ sort: async () => existing }),
      create: async () => {
        createCalled = true;
      },
    };

    const service = { _id: new mongoose.Types.ObjectId(), name: 'Orders API', environment: 'Production' };
    const check = { isSuccess: false, statusCode: 502, responseTimeMs: 280, errorMessage: '502' };

    const { incidentAction } = await reconcileIncident(service, check, MockIncidentModel);
    assert.equal(incidentAction, null);
    assert.equal(createCalled, false);
  });

  it('auto-resolves open incident when service recovers', async () => {
    let saved = false;
    const openIncident = {
      _id: new mongoose.Types.ObjectId(),
      status: 'Investigating',
      resolvedAt: null,
      updates: [{ message: 'Initial failure', status: 'Investigating', timestamp: new Date() }],
      save: async () => {
        saved = true;
      },
    };
    const MockIncidentModel = {
      findOne: () => ({ sort: async () => openIncident }),
      create: async () => {
        throw new Error('Should not create incident on success');
      },
    };

    const service = { _id: new mongoose.Types.ObjectId(), name: 'Orders API', environment: 'Production' };
    const check = { isSuccess: true, statusCode: 200, responseTimeMs: 95, errorMessage: null };

    const { incident, incidentAction } = await reconcileIncident(service, check, MockIncidentModel);
    assert.equal(incidentAction, 'resolved');
    assert.equal(saved, true);
    assert.equal(incident.status, 'Resolved');
    assert.ok(incident.resolvedAt instanceof Date);
    assert.equal(incident.updates.length, 2);
    assert.equal(incident.updates[1].status, 'Resolved');
  });
});
