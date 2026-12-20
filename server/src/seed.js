import 'dotenv/config';
import { connectDB, disconnectDB } from './config/db.js';
import { Service } from './models/Service.js';
import { HealthCheck } from './models/HealthCheck.js';
import { Incident } from './models/Incident.js';

const now = Date.now();
const minutesAgo = (m) => new Date(now - m * 60 * 1000);

const SAMPLE_SERVICES = [
  {
    name: 'Core Payments Gateway',
    url: 'https://httpstat.us/200',
    environment: 'Production',
    expectedStatus: 200,
    currentStatus: 'UP',
    baseLatency: 145,
    failureIndices: [],
  },
  {
    name: 'Auth & Token Service',
    url: 'https://jsonplaceholder.typicode.com/posts/1',
    environment: 'Production',
    expectedStatus: 200,
    currentStatus: 'UP',
    baseLatency: 92,
    failureIndices: [14],
  },
  {
    name: 'Billing Webhook Worker',
    url: 'https://httpstat.us/500',
    environment: 'Production',
    expectedStatus: 200,
    currentStatus: 'DOWN',
    baseLatency: 410,
    failureIndices: [0, 1, 2],
  },
  {
    name: 'Public GitHub API Proxy',
    url: 'https://api.github.com',
    environment: 'Staging',
    expectedStatus: 200,
    currentStatus: 'UP',
    baseLatency: 215,
    failureIndices: [11],
  },
  {
    name: 'Notification Sandbox',
    url: 'https://httpstat.us/200?sleep=350',
    environment: 'Development',
    expectedStatus: 200,
    currentStatus: 'UP',
    baseLatency: 380,
    failureIndices: [],
  },
];

async function seed() {
  try {
    await connectDB();

    await Promise.all([
      HealthCheck.deleteMany({}),
      Incident.deleteMany({}),
      Service.deleteMany({}),
    ]);
    console.log('[Seed] Cleared existing Service, HealthCheck, and Incident records.');

    const createdServices = [];

    for (const def of SAMPLE_SERVICES) {
      const checks = [];
      for (let i = 19; i >= 0; i -= 1) {
        const isFailure = def.failureIndices.includes(i);
        const jitter = Math.round((Math.sin(i * 1.7 + def.baseLatency) * 0.25) * def.baseLatency);
        const responseTimeMs = Math.max(25, def.baseLatency + jitter);
        checks.push({
          statusCode: isFailure ? 500 : def.expectedStatus,
          responseTimeMs,
          isSuccess: !isFailure,
          errorMessage: isFailure
            ? `Expected HTTP ${def.expectedStatus} but received HTTP 500`
            : null,
          checkedAt: minutesAgo(i * 5 + 2),
        });
      }

      const latestCheck = checks[checks.length - 1];
      const service = await Service.create({
        name: def.name,
        url: def.url,
        environment: def.environment,
        expectedStatus: def.expectedStatus,
        currentStatus: def.currentStatus,
        lastCheckedAt: latestCheck.checkedAt,
        lastLatencyMs: latestCheck.responseTimeMs,
        monitoringEnabled: true,
        checkIntervalMinutes: 5,
        failureThreshold: 1,
        consecutiveFailures: def.currentStatus === 'DOWN' ? 3 : 0,
        lastSuccessAt: def.currentStatus === 'UP' ? latestCheck.checkedAt : null,
      });

      await HealthCheck.insertMany(
        checks.map((c) => ({ ...c, service: service._id }))
      );

      createdServices.push({ service, latestCheck });
    }

    // Create 1 open SEV-1 incident on the failing Billing Webhook Worker.
    const failingEntry = createdServices.find((e) => e.service.name === 'Billing Webhook Worker');
    if (failingEntry) {
      await Incident.create({
        service: failingEntry.service._id,
        title: `${failingEntry.service.name} health check failed`,
        status: 'Investigating',
        severity: 'SEV-1',
        updates: [
          {
            message: 'Automated alert: Expected HTTP 200 but received HTTP 500 (latency: 410ms).',
            status: 'Investigating',
            timestamp: minutesAgo(12),
          },
          {
            message: 'On-call engineer acknowledged the alert and is inspecting upstream worker logs.',
            status: 'Investigating',
            timestamp: minutesAgo(6),
          },
        ],
      });
    }

    console.log(`[Seed] Inserted ${createdServices.length} services, ${createdServices.length * 20} health checks, and 1 active incident.`);
  } catch (err) {
    console.error('[Seed] Failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

seed();
