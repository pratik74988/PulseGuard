import { Router } from 'express';
import { getDashboardSummary } from '../controllers/serviceController.js';

const router = Router();

router.get('/summary', getDashboardSummary);

export default router;
