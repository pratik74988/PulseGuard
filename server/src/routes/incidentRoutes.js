import { Router } from 'express';
import { listIncidents, updateIncident } from '../controllers/incidentController.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { incidentQuerySchema, updateIncidentSchema } from '../validators/schemas.js';

const router = Router();

router.get('/', validate(incidentQuerySchema, 'query'), listIncidents);
router.patch('/:id', validateObjectId('id'), validate(updateIncidentSchema, 'body'), updateIncident);

export default router;
