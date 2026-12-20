import { Service } from '../models/Service.js';
import { HealthCheck } from '../models/HealthCheck.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * GET /api/services
 * Lists all monitored services with aggregated uptimePercentage & totalChecks.
 * Supports optional ?environment= and ?status= query filters.
 */
export async function listServices(req, res, next) {
  try {
    const filter = {};
    if (req.query.environment) {
      filter.environment = req.query.environment;
    }
    if (req.query.status) {
      filter.currentStatus = req.query.status;
    }

    const services = await Service.find(filter).sort({ createdAt: -1 }).lean();
    const serviceIds = services.map((s) => s._id);

    // Aggregate uptime percentages across all HealthCheck records per service.
    const uptimeStats = await HealthCheck.aggregate([
      { $match: { service: { $in: serviceIds } } },
      {
        $group: {
          _id: '$service',
          totalChecks: { $sum: 1 },
          successfulChecks: {
            $sum: { $cond: ['$isSuccess', 1, 0] },
          },
          avgLatencyMs: { $avg: '$responseTimeMs' },
        },
      },
    ]);

    const statsMap = new Map(
      uptimeStats.map((stat) => [
        stat._id.toString(),
        {
          totalChecks: stat.totalChecks,
          uptimePercentage:
            stat.totalChecks > 0
              ? Number(((stat.successfulChecks / stat.totalChecks) * 100).toFixed(2))
              : null,
          avgLatencyMs:
            stat.avgLatencyMs != null ? Math.round(stat.avgLatencyMs) : null,
        },
      ])
    );

    const enriched = services.map((service) => {
      const stat = statsMap.get(service._id.toString());
      return {
        ...service,
        uptimePercentage: stat ? stat.uptimePercentage : null,
        totalChecks: stat ? stat.totalChecks : 0,
        avgLatencyMs: stat ? stat.avgLatencyMs : null,
      };
    });

    res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/services
 */
export async function createService(req, res, next) {
  try {
    const service = await Service.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Service created successfully',
      data: {
        ...service.toObject(),
        uptimePercentage: null,
        totalChecks: 0,
        avgLatencyMs: null,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/services/:id
 * Returns a single service, its aggregated uptime, and the last 20 health checks.
 */
export async function getServiceById(req, res, next) {
  try {
    const { id } = req.params;
    const service = await Service.findById(id).lean();
    if (!service) {
      throw new AppError('Service not found', 404);
    }

    const [recentChecks, uptimeAgg, openIncident] = await Promise.all([
      HealthCheck.find({ service: id }).sort({ checkedAt: -1 }).limit(20).lean(),
      HealthCheck.aggregate([
        { $match: { service: service._id } },
        {
          $group: {
            _id: null,
            totalChecks: { $sum: 1 },
            successfulChecks: { $sum: { $cond: ['$isSuccess', 1, 0] } },
            avgLatencyMs: { $avg: '$responseTimeMs' },
          },
        },
      ]),
      Incident.findOne({ service: id, status: { $ne: 'Resolved' } })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const stat = uptimeAgg[0];
    const uptimePercentage =
      stat && stat.totalChecks > 0
        ? Number(((stat.successfulChecks / stat.totalChecks) * 100).toFixed(2))
        : null;

    res.status(200).json({
      success: true,
      data: {
        service: {
          ...service,
          uptimePercentage,
          totalChecks: stat ? stat.totalChecks : 0,
          avgLatencyMs: stat && stat.avgLatencyMs != null ? Math.round(stat.avgLatencyMs) : null,
        },
        checks: recentChecks,
        openIncident: openIncident || null,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/services/:id
 */
export async function updateService(req, res, next) {
  try {
    const service = await Service.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    ).lean();

    if (!service) {
      throw new AppError('Service not found', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Service updated successfully',
      data: service,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/services/:id
 * Cascade-deletes associated HealthCheck and Incident documents.
 */
export async function deleteService(req, res, next) {
  try {
    const { id } = req.params;
    const service = await Service.findByIdAndDelete(id).lean();
    if (!service) {
      throw new AppError('Service not found', 404);
    }

    const [deletedChecks, deletedIncidents] = await Promise.all([
      HealthCheck.deleteMany({ service: id }),
      Incident.deleteMany({ service: id }),
    ]);

    res.status(200).json({
      success: true,
      message: 'Service deleted successfully',
      data: {
        deletedServiceId: id,
        deletedChecksCount: deletedChecks.deletedCount,
        deletedIncidentsCount: deletedIncidents.deletedCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/dashboard/summary
 * Aggregates KPI metrics across services, health checks, and incidents.
 */
export async function getDashboardSummary(_req, res, next) {
  try {
    const [statusCounts, activeIncidents, checkAgg, latencyAgg] = await Promise.all([
      Service.aggregate([
        {
          $group: {
            _id: '$currentStatus',
            count: { $sum: 1 },
          },
        },
      ]),
      Incident.countDocuments({ status: { $ne: 'Resolved' } }),
      HealthCheck.aggregate([
        {
          $group: {
            _id: null,
            totalChecks: { $sum: 1 },
            successfulChecks: { $sum: { $cond: ['$isSuccess', 1, 0] } },
          },
        },
      ]),
      Service.aggregate([
        { $match: { lastLatencyMs: { $ne: null } } },
        {
          $group: {
            _id: null,
            avgLatencyMs: { $avg: '$lastLatencyMs' },
          },
        },
      ]),
    ]);

    const counts = { UP: 0, DOWN: 0, UNKNOWN: 0 };
    for (const row of statusCounts) {
      if (row._id in counts) counts[row._id] = row.count;
    }

    const totalServices = counts.UP + counts.DOWN + counts.UNKNOWN;
    const totalChecks = checkAgg[0]?.totalChecks ?? 0;
    const successfulChecks = checkAgg[0]?.successfulChecks ?? 0;
    const overallUptimePercent =
      totalChecks > 0 ? Number(((successfulChecks / totalChecks) * 100).toFixed(2)) : 0;
    const avgLatencyMs =
      latencyAgg[0]?.avgLatencyMs != null ? Math.round(latencyAgg[0].avgLatencyMs) : 0;

    res.status(200).json({
      success: true,
      data: {
        totalServices,
        upCount: counts.UP,
        downCount: counts.DOWN,
        unknownCount: counts.UNKNOWN,
        activeIncidents,
        avgLatencyMs,
        overallUptimePercent,
      },
    });
  } catch (err) {
    next(err);
  }
}
