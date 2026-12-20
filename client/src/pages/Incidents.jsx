import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import axiosClient from '../api/axiosClient.js';
import IncidentTimeline from '../components/IncidentTimeline.jsx';

const SEVERITY_BADGE = {
  'SEV-1': 'bg-rose-600 text-white',
  'SEV-2': 'bg-amber-500 text-slate-950',
  'SEV-3': 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
};

const STATUS_BADGE = {
  Investigating: 'bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:text-rose-400',
  Identified: 'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-400',
  Resolved: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400',
};

export default function Incidents({ onNotify, onIncidentCountChange }) {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [statusFilter, setStatusFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [updatingId, setUpdatingId] = useState(null);

  const loadIncidents = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const params = {};
        if (statusFilter !== 'All') params.status = statusFilter;
        if (severityFilter !== 'All') params.severity = severityFilter;

        const [filteredRes, summaryRes] = await Promise.all([
          axiosClient.get('/incidents', { params }),
          axiosClient.get('/dashboard/summary'),
        ]);

        setIncidents(filteredRes.data);
        onIncidentCountChange?.(summaryRes.data.activeIncidents);

        // Auto-expand open incidents on initial load for immediate triage.
        if (!silent) {
          const openIds = filteredRes.data
            .filter((inc) => inc.status !== 'Resolved')
            .map((inc) => inc._id);
          setExpandedIds(new Set(openIds));
        }
      } catch (err) {
        onNotify('error', err.message || 'Failed to load incidents.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, severityFilter, onNotify, onIncidentCountChange]
  );

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleUpdateIncident = async (incidentId, payload) => {
    setUpdatingId(incidentId);
    try {
      const res = await axiosClient.patch(`/incidents/${incidentId}`, payload);
      setIncidents((prev) =>
        prev.map((item) => (item._id === incidentId ? res.data : item))
      );
      onNotify(
        'success',
        payload.status === 'Resolved'
          ? 'Incident marked as Resolved.'
          : 'Timeline update posted.'
      );
      const summaryRes = await axiosClient.get('/dashboard/summary');
      onIncidentCountChange?.(summaryRes.data.activeIncidents);
    } catch (err) {
      onNotify('error', err.message || 'Could not update incident.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Incident Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track outages, post investigation notes, and transition incidents to resolution.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadIncidents({ silent: true })}
          disabled={refreshing}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80">
        <select
          aria-label="Filter incidents by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <option value="All">All Statuses</option>
          <option value="Investigating">Investigating</option>
          <option value="Identified">Identified</option>
          <option value="Resolved">Resolved</option>
        </select>

        <select
          aria-label="Filter incidents by severity"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <option value="All">All Severities</option>
          <option value="SEV-1">SEV-1</option>
          <option value="SEV-2">SEV-2</option>
          <option value="SEV-3">SEV-3</option>
        </select>
      </div>

      {/* Incidents List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : incidents.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900/60">
          <div className="mb-3 rounded-full bg-emerald-500/10 p-3 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            No incidents found
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            All monitored endpoints matching these filters are running smoothly.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {incidents.map((incident) => {
            const isExpanded = expandedIds.has(incident._id);
            return (
              <div
                key={incident._id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/80"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-bold tracking-wide ${
                          SEVERITY_BADGE[incident.severity] || SEVERITY_BADGE['SEV-2']
                        }`}
                      >
                        {incident.severity}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                          STATUS_BADGE[incident.status] || STATUS_BADGE.Investigating
                        }`}
                      >
                        {incident.status !== 'Resolved' && (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {incident.status}
                      </span>

                      {incident.service?.environment && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {incident.service.environment}
                        </span>
                      )}
                    </div>

                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      {incident.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      {incident.service?._id && (
                        <Link
                          to={`/services/${incident.service._id}`}
                          className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                        >
                          {incident.service.name}
                        </Link>
                      )}
                      <span>Opened: {new Date(incident.createdAt).toLocaleString()}</span>
                      {incident.resolvedAt && (
                        <span>Resolved: {new Date(incident.resolvedAt).toLocaleString()}</span>
                      )}
                      <span>{incident.updates?.length || 0} timeline update(s)</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleExpand(incident._id)}
                    className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {isExpanded ? (
                      <>
                        Hide Timeline <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        View &amp; Update <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-4">
                    <IncidentTimeline
                      incident={incident}
                      onUpdate={handleUpdateIncident}
                      updating={updatingId === incident._id}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
