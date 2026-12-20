import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Radio,
  XCircle,
} from 'lucide-react';
import axiosClient from '../api/axiosClient.js';

export default function ServiceDetail({ onNotify }) {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pinging, setPinging] = useState(false);
  const [error, setError] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get(`/services/${id}`);
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Could not load service details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handlePing = async () => {
    if (!data?.service) return;
    setPinging(true);
    try {
      const res = await axiosClient.post(`/services/${id}/ping`);
      const { check, incidentAction } = res.data;
      let extra = '';
      if (incidentAction === 'created') extra = ' Incident opened automatically.';
      if (incidentAction === 'resolved') extra = ' Open incident resolved.';
      onNotify(
        check.isSuccess ? 'success' : 'error',
        check.isSuccess
          ? `HTTP ${check.statusCode} in ${check.responseTimeMs}ms.${extra}`
          : `${check.errorMessage}.${extra}`
      );
      await loadDetail();
    } catch (err) {
      onNotify('error', err.message || 'Ping failed.');
    } finally {
      setPinging(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-32 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (error || !data?.service) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-50 p-8 text-center dark:bg-rose-950/30">
        <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
          {error || 'Service not found.'}
        </p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </Link>
      </div>
    );
  }

  const { service, checks, openIncident } = data;
  // Chart displays oldest -> newest left-to-right.
  const chartChecks = [...checks].reverse();
  const maxLatency = Math.max(100, ...chartChecks.map((c) => c.responseTimeMs || 0));

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>

      {/* Metadata Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{service.name}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                service.currentStatus === 'UP'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : service.currentStatus === 'DOWN'
                  ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                  : 'bg-slate-500/10 text-slate-600 dark:text-slate-400'
              }`}
            >
              {service.currentStatus}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {service.environment}
            </span>
          </div>

          <a
            href={service.url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 font-mono text-sm text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400"
          >
            {service.url}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <button
          type="button"
          onClick={handlePing}
          disabled={pinging}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
        >
          {pinging ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />}
          <span>{pinging ? 'Pinging...' : 'Ping Now'}</span>
        </button>
      </div>

      {/* Open Incident Banner */}
      {openIncident && (
        <div className="flex flex-col gap-3 rounded-xl border border-rose-500/30 bg-rose-50 p-4 dark:bg-rose-950/30 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                Active Incident: {openIncident.title} ({openIncident.severity})
              </p>
              <p className="text-xs text-rose-700 dark:text-rose-300">
                Status: {openIncident.status} · Started{' '}
                {new Date(openIncident.createdAt).toLocaleString()}
              </p>
            </div>
          </div>
          <Link
            to="/incidents"
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
          >
            Manage Incident
          </Link>
        </div>
      )}

      {/* Quick Metrics */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Uptime</p>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
            {service.uptimePercentage != null ? `${service.uptimePercentage.toFixed(2)}%` : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Avg Latency
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
            {service.avgLatencyMs != null ? `${service.avgLatencyMs} ms` : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Expected Status
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
            HTTP {service.expectedStatus}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80">
          <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Checks
          </p>
          <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
            {service.totalChecks ?? 0}
          </p>
        </div>
      </div>

      {/* Latency Bar Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Response Latency Trend (Last {chartChecks.length} Checks)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hover any bar for exact status code, timestamp, and response time.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            Peak: {maxLatency} ms
          </span>
        </div>

        {chartChecks.length === 0 ? (
          <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No health checks recorded yet. Click &ldquo;Ping Now&rdquo; to collect your first sample.
          </div>
        ) : (
          <div className="flex h-48 items-end gap-1.5 border-b border-slate-200 pb-2 pt-6 dark:border-slate-800">
            {chartChecks.map((check) => {
              const heightPct = Math.max(8, Math.round((check.responseTimeMs / maxLatency) * 100));
              return (
                <div
                  key={check._id}
                  className="group relative flex h-full flex-1 flex-col justify-end"
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-md transition-all ${
                      check.isSuccess
                        ? 'bg-emerald-500/80 group-hover:bg-emerald-400'
                        : 'bg-rose-500/85 group-hover:bg-rose-400'
                    }`}
                  />
                  <div className="pointer-events-none absolute -top-10 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white shadow-md group-hover:block dark:bg-slate-800">
                    {check.responseTimeMs}ms · HTTP {check.statusCode ?? 'ERR'}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Check Log Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Chronological Check Logs
          </h2>
        </div>

        {checks.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No checks logged for this service yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Checked At</th>
                  <th className="px-6 py-3">Result</th>
                  <th className="px-6 py-3">Status Code</th>
                  <th className="px-6 py-3 text-right">Response Time</th>
                  <th className="px-6 py-3">Error / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {checks.map((check) => (
                  <tr key={check._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="whitespace-nowrap px-6 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {new Date(check.checkedAt).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3">
                      {check.isSuccess ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
                          <XCircle className="h-3.5 w-3.5" />
                          Fail
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 font-mono text-xs text-slate-700 dark:text-slate-200">
                      {check.statusCode ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right font-mono text-xs text-slate-700 dark:text-slate-200">
                      {check.responseTimeMs} ms
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {check.errorMessage || 'OK'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
