import { Router } from 'express';
import {
  listServices,
  createService,
  getServiceById,
  updateService,
  deleteService,
} from '../controllers/serviceController.js';
import { pingService } from '../controllers/checkController.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import {
  createServiceSchema,
  updateServiceSchema,
  serviceQuerySchema,
} from '../validators/schemas.js';

const router = Router();

router
  .route('/')
  .get(validate(serviceQuerySchema, 'query'), listServices)
  .post(validate(createServiceSchema, 'body'), createService);

router
  .route('/:id')
  .get(validateObjectId('id'), getServiceById)
  .put(validateObjectId('id'), validate(updateServiceSchema, 'body'), updateService)
  .delete(validateObjectId('id'), deleteService);

router.post('/:id/ping', validateObjectId('id'), pingService);

export default router;
