import { Service } from '../models/Service.js';
import { performHealthCheck } from '../controllers/checkController.js';

let schedulerTimer = null;
const activeChecks = new Set();

export function startMonitorScheduler() {
  if (schedulerTimer) return schedulerTimer;

  const intervalMs = Number(process.env.MONITOR_SCAN_INTERVAL_MS) || 30000;
  const runDueChecks = async () => {
    try {
      const now = new Date();
      const services = await Service.find({ monitoringEnabled: true }).lean();

      await Promise.all(
        services.map(async (service) => {
          if (activeChecks.has(service._id.toString())) return;

          const intervalForService = (service.checkIntervalMinutes || 5) * 60 * 1000;
          const lastChecked = service.lastCheckedAt ? new Date(service.lastCheckedAt).getTime() : 0;
          if (lastChecked && now.getTime() - lastChecked < intervalForService) return;

          const id = service._id.toString();
          activeChecks.add(id);
          try {
            const liveService = await Service.findById(id);
            if (liveService) {
              await performHealthCheck(liveService);
              console.log(`[Monitor] Checked ${liveService.name}: ${liveService.currentStatus}`);
            }
          } catch (err) {
            console.error(`[Monitor] Failed to check ${service.name}: ${err.message}`);
          } finally {
            activeChecks.delete(id);
          }
        })
      );
    } catch (err) {
      console.error(`[Monitor] Scheduler scan failed: ${err.message}`);
    }
  };

  runDueChecks();
  schedulerTimer = setInterval(runDueChecks, intervalMs);
  schedulerTimer.unref();
  return schedulerTimer;
}

export function stopMonitorScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
