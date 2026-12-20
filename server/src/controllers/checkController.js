import { Service } from '../models/Service.js';
import { HealthCheck } from '../models/HealthCheck.js';
import { Incident } from '../models/Incident.js';
import { executePing } from '../services/pingService.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Applies auto-incident state transitions based on the latest ping outcome:
 * - Failed ping with no open incident -> creates an Investigating incident.
 * - Successful ping with an open incident -> appends a recovery note and resolves it.
 */
export async function reconcileIncident(service, check, IncidentModel = Incident) {
  const openIncident = await IncidentModel.findOne({
    service: service._id,
    status: { $ne: 'Resolved' },
  }).sort({ createdAt: -1 });

  const failureThreshold = service.failureThreshold ?? 1;
  const consecutiveFailures = service.consecutiveFailures ?? (check.isSuccess ? 0 : 1);

  if (!check.isSuccess && !openIncident && consecutiveFailures >= failureThreshold) {
    const severity = service.environment === 'Production' ? 'SEV-1' : 'SEV-2';
    const detail = check.errorMessage || `Health check failed with status ${check.statusCode ?? 'N/A'}`;
    const created = await IncidentModel.create({
      service: service._id,
      title: `${service.name} health check failed`,
      status: 'Investigating',
      severity,
      updates: [
        {
          message: `Automated alert: ${detail} (latency: ${check.responseTimeMs}ms).`,
          status: 'Investigating',
          timestamp: check.checkedAt || new Date(),
        },
      ],
    });
    return { incident: created, incidentAction: 'created' };
  }

  if (check.isSuccess && openIncident) {
    const now = new Date();
    openIncident.status = 'Resolved';
    openIncident.resolvedAt = now;
    openIncident.updates.push({
      message: `Automated recovery detected: endpoint returned HTTP ${check.statusCode} in ${check.responseTimeMs}ms.`,
      status: 'Resolved',
      timestamp: now,
    });
    await openIncident.save();
    return { incident: openIncident, incidentAction: 'resolved' };
  }

  return { incident: openIncident || null, incidentAction: null };
}

export async function performHealthCheck(service) {
  const result = await executePing(service.url, service.expectedStatus);
  const checkedAt = new Date();

  const check = await HealthCheck.create({
    service: service._id,
    statusCode: result.statusCode,
    responseTimeMs: result.responseTimeMs,
    isSuccess: result.isSuccess,
    errorMessage: result.errorMessage,
    checkedAt,
  });

  service.currentStatus = result.isSuccess ? 'UP' : 'DOWN';
  service.lastCheckedAt = checkedAt;
  service.lastLatencyMs = result.responseTimeMs;
  if (result.isSuccess) {
    service.consecutiveFailures = 0;
    service.lastSuccessAt = checkedAt;
  } else {
    service.consecutiveFailures = (service.consecutiveFailures || 0) + 1;
  }
  await service.save();

  const reconciliation = await reconcileIncident(service, check);
  return { service, check, ...reconciliation };
}

/**
 * POST /api/services/:id/ping
 * Executes an HTTP GET health check (5s timeout), logs result, updates service status,
 * and triggers automatic incident creation or resolution.
 */
export async function pingService(req, res, next) {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      throw new AppError('Service not found', 404);
    }

    const { check, incident, incidentAction } = await performHealthCheck(service);

    res.status(200).json({
      success: true,
      message: check.isSuccess
        ? `Ping succeeded (${check.statusCode} in ${check.responseTimeMs}ms)`
        : `Ping failed: ${check.errorMessage}`,
      data: {
        service,
        check,
        incident,
        incidentAction,
      },
    });
  } catch (err) {
    next(err);
  }
}
