import { Link } from 'react-router-dom';
import {
  Activity,
  ExternalLink,
  Eye,
  Loader2,
  Pencil,
  Radio,
  Trash2,
} from 'lucide-react';

const STATUS_DOT = {
  UP: 'bg-emerald-500',
  DOWN: 'bg-rose-500',
  UNKNOWN: 'bg-slate-400',
};

const STATUS_BADGE = {
  UP: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400',
  DOWN: 'bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:text-rose-400',
  UNKNOWN: 'bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:text-slate-400',
};

const ENV_BADGE = {
  Production: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  Staging: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  Development: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
};

export function formatRelativeTime(isoDate) {
  if (!isoDate) return 'Never';
  const diffSec = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(isoDate).toLocaleDateString();
}

export default function ServiceTable({
  services,
  loading,
  pingingIds,
  onPing,
  onEdit,
  onDelete,
}) {
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="space-y-4">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  if (!services.length) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900/60">
        <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-400 dark:bg-slate-800">
          <Activity className="h-6 w-6" />
        </div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          No services match your filters
        </h3>
        <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          Add an API endpoint to start tracking uptime, latency, and automated incidents.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Service</th>
              <th className="px-4 py-3.5">Environment</th>
              <th className="px-4 py-3.5 text-right">Uptime</th>
              <th className="px-4 py-3.5 text-right">Latency</th>
              <th className="px-4 py-3.5">Last Checked</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {services.map((service) => {
              const isPinging = pingingIds.has(service._id);
              return (
                <tr
                  key={service._id}
                  className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                >
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                        STATUS_BADGE[service.currentStatus] || STATUS_BADGE.UNKNOWN
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          STATUS_DOT[service.currentStatus] || STATUS_DOT.UNKNOWN
                        } ${service.currentStatus === 'UP' ? 'animate-pulse' : ''}`}
                      />
                      {service.currentStatus}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <Link
                      to={`/services/${service._id}`}
                      className="font-semibold text-slate-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400"
                    >
                      {service.name}
                    </Link>
                    <div className="mt-0.5 flex items-center gap-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                      <span className="max-w-[260px] truncate">{service.url}</span>
                      <a
                        href={service.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        title="Open endpoint URL"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${
                        ENV_BADGE[service.environment] || ENV_BADGE.Development
                      }`}
                    >
                      {service.environment}
                    </span>
                    <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                      {service.monitoringEnabled === false
                        ? 'Monitoring paused'
                        : `Every ${service.checkIntervalMinutes || 5}m`}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs font-medium text-slate-700 dark:text-slate-200">
                    {service.uptimePercentage != null ? `${service.uptimePercentage.toFixed(1)}%` : '—'}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-xs font-medium text-slate-700 dark:text-slate-200">
                    {service.lastLatencyMs != null ? `${service.lastLatencyMs} ms` : '—'}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                    {formatRelativeTime(service.lastCheckedAt)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPing(service)}
                        disabled={isPinging}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 disabled:opacity-60 dark:text-emerald-300"
                        title="Execute live HTTP health check"
                      >
                        {isPinging ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Radio className="h-3.5 w-3.5" />
                        )}
                        <span>{isPinging ? 'Pinging' : 'Ping Now'}</span>
                      </button>

                      <Link
                        to={`/services/${service._id}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        title="View Details"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Link>

                      <button
                        type="button"
                        onClick={() => onEdit(service)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        title="Edit Service"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDelete(service)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-rose-600 transition-colors hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-500/10"
                        title="Delete Service"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
