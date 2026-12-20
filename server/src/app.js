import express from 'express';
import cors from 'cors';
import serviceRoutes from './routes/serviceRoutes.js';
import checkRoutes from './routes/checkRoutes.js';
import incidentRoutes from './routes/incidentRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'PulseGuard API',
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/services', serviceRoutes);
  app.use('/api/dashboard', checkRoutes);
  app.use('/api/incidents', incidentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp();
