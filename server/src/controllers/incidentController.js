import { Incident } from '../models/Incident.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * GET /api/incidents
 * Lists incidents populated with parent service metadata.
 * Supports optional ?status= and ?severity= query filters.
 */
export async function listIncidents(req, res, next) {
  try {
    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.severity) {
      filter.severity = req.query.severity;
    }

    const incidents = await Incident.find(filter)
      .populate('service', 'name url environment currentStatus')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: incidents,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/incidents/:id
 * Appends a status update note to the incident timeline and optionally transitions status.
 */
export async function updateIncident(req, res, next) {
  try {
    const { message, status } = req.body;
    const incident = await Incident.findById(req.params.id);

    if (!incident) {
      throw new AppError('Incident not found', 404);
    }

    const nextStatus = status || incident.status;

    incident.updates.push({
      message,
      status: nextStatus,
      timestamp: new Date(),
    });

    if (status) {
      incident.status = status;
      if (status === 'Resolved') {
        incident.resolvedAt = new Date();
      } else {
        // Clear resolvedAt if an engineer reopens a previously resolved incident.
        incident.resolvedAt = null;
      }
    }

    await incident.save();
    await incident.populate('service', 'name url environment currentStatus');

    res.status(200).json({
      success: true,
      message: 'Incident updated successfully',
      data: incident,
    });
  } catch (err) {
    next(err);
  }
}
