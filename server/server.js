import 'dotenv/config';
import { connectDB, disconnectDB } from './src/config/db.js';
import app from './src/app.js';
import { startMonitorScheduler, stopMonitorScheduler } from './src/services/monitorScheduler.js';

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await connectDB();
    startMonitorScheduler();

    const server = app.listen(PORT, () => {
      console.log(`[Server] PulseGuard API listening on http://localhost:${PORT}`);
    });

    const shutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        stopMonitorScheduler();
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[Server] Failed to start:', err.message);
    process.exit(1);
  }
}

startServer();
