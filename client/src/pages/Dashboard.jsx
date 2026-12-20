import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpCircle,
  Gauge,
  Download,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Server,
  XCircle,
} from 'lucide-react';
import axiosClient from '../api/axiosClient.js';
import StatsCard from '../components/StatsCard.jsx';
import ServiceTable from '../components/ServiceTable.jsx';
import ServiceModal from '../components/ServiceModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

export default function Dashboard({ onNotify, onSummaryChange }) {
  const [summary, setSummary] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [envFilter, setEnvFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [pingingIds, setPingingIds] = useState(() => new Set());
  const [pingingAll, setPingingAll] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const params = {};
        if (envFilter !== 'All') params.environment = envFilter;
        if (statusFilter !== 'All') params.status = statusFilter;

        const [summaryRes, servicesRes] = await Promise.all([
          axiosClient.get('/dashboard/summary'),
          axiosClient.get('/services', { params }),
        ]);

        setSummary(summaryRes.data);
        setServices(servicesRes.data);
        onSummaryChange?.(summaryRes.data);
      } catch (err) {
        onNotify('error', err.message || 'Failed to load dashboard data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [envFilter, statusFilter, onNotify, onSummaryChange]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const timer = setInterval(() => fetchData({ silent: true }), 30000);
    return () => clearInterval(timer);
  }, [fetchData]);

  const handleOpenAdd = () => {
    setEditingService(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (service) => {
    setEditingService(service);
    setModalOpen(true);
  };

  const handleSaveService = async (payload) => {
    setSaving(true);
    try {
      if (editingService) {
        await axiosClient.put(`/services/${editingService._id}`, payload);
        onNotify('success', `Updated "${payload.name}".`);
      } else {
        await axiosClient.post('/services', payload);
        onNotify('success', `Added "${payload.name}" to PulseGuard.`);
      }
      setModalOpen(false);
      setEditingService(null);
      await fetchData({ silent: true });
    } catch (err) {
      onNotify('error', err.message || 'Could not save service.');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handlePing = async (service) => {
    setPingingIds((prev) => new Set(prev).add(service._id));
    try {
      const res = await axiosClient.post(`/services/${service._id}/ping`);
      const { check, incidentAction } = res.data;
      let extra = '';
      if (incidentAction === 'created') extra = ' New incident opened automatically.';
      if (incidentAction === 'resolved') extra = ' Open incident resolved automatically.';

      onNotify(
        check.isSuccess ? 'success' : 'error',
        `${service.name}: ${
          check.isSuccess
            ? `HTTP ${check.statusCode} in ${check.responseTimeMs}ms`
            : check.errorMessage
        }.${extra}`
      );
      await fetchData({ silent: true });
    } catch (err) {
      onNotify('error', err.message || `Failed to ping ${service.name}.`);
    } finally {
      setPingingIds((prev) => {
        const next = new Set(prev);
        next.delete(service._id);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axiosClient.delete(`/services/${deleteTarget._id}`);
      onNotify('success', `Deleted "${deleteTarget.name}" and its check history.`);
      setDeleteTarget(null);
      await fetchData({ silent: true });
    } catch (err) {
      onNotify('error', err.message || 'Failed to delete service.');
    } finally {
      setDeleting(false);
    }
  };

  const handlePingAll = async () => {
    if (!services.length) return;
    setPingingAll(true);
    setPingingIds(new Set(services.map((service) => service._id)));
    try {
      const results = await Promise.allSettled(
        services.map((service) => axiosClient.post(`/services/${service._id}/ping`))
      );
      const failed = results.filter((result) => result.status === 'rejected').length;
      onNotify(
        failed ? 'error' : 'success',
        failed
          ? `Pinged ${services.length - failed} services; ${failed} requests failed.`
          : `Successfully pinged ${services.length} services.`
      );
      await fetchData({ silent: true });
    } finally {
      setPingingAll(false);
      setPingingIds(new Set());
    }
  };

  const handleExport = () => {
    const rows = [
      ['Service', 'URL', 'Environment', 'Status', 'Uptime %', 'Latency ms', 'Last Checked'],
      ...filteredServices.map((service) => [
        service.name,
        service.url,
        service.environment,
        service.currentStatus,
        service.uptimePercentage ?? '',
        service.lastLatencyMs ?? '',
        service.lastCheckedAt ? new Date(service.lastCheckedAt).toISOString() : '',
      ]),
    ];
    const csv = rows
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `pulseguard-services-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const filteredServices = services.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Operations Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor REST endpoints, response latency, and automated incident transitions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePingAll}
            disabled={pingingAll || !services.length}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 disabled:opacity-60 dark:text-emerald-300"
          >
            <Radio className={`h-4 w-4 ${pingingAll ? 'animate-pulse' : ''}`} />
            <span>{pingingAll ? 'Pinging...' : 'Ping All'}</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={!filteredServices.length}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => fetchData({ silent: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            <span>Add Service</span>
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatsCard
          title="Total Services"
          value={summary?.totalServices ?? 0}
          icon={Server}
          tone="sky"
          loading={loading}
        />
        <StatsCard
          title="Services Up"
          value={summary?.upCount ?? 0}
          icon={ArrowUpCircle}
          tone="emerald"
          loading={loading}
        />
        <StatsCard
          title="Services Down"
          value={summary?.downCount ?? 0}
          icon={XCircle}
          tone="rose"
          loading={loading}
        />
        <StatsCard
          title="Overall Uptime"
          value={`${(summary?.overallUptimePercent ?? 0).toFixed(1)}%`}
          icon={Activity}
          tone="emerald"
          loading={loading}
        />
        <StatsCard
          title="Avg Latency"
          value={`${summary?.avgLatencyMs ?? 0} ms`}
          icon={Gauge}
          tone="amber"
          loading={loading}
        />
        <StatsCard
          title="Active Incidents"
          value={summary?.activeIncidents ?? 0}
          icon={AlertTriangle}
          tone={(summary?.activeIncidents ?? 0) > 0 ? 'rose' : 'neutral'}
          loading={loading}
        />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/80 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by service name or URL..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by environment"
            value={envFilter}
            onChange={(e) => setEnvFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="All">All Environments</option>
            <option value="Production">Production</option>
            <option value="Staging">Staging</option>
            <option value="Development">Development</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="All">All Statuses</option>
            <option value="UP">UP</option>
            <option value="DOWN">DOWN</option>
            <option value="UNKNOWN">UNKNOWN</option>
          </select>
        </div>
      </div>

      {/* Services Table */}
      <ServiceTable
        services={filteredServices}
        loading={loading}
        pingingIds={pingingIds}
        onPing={handlePing}
        onEdit={handleOpenEdit}
        onDelete={setDeleteTarget}
      />

      {/* Add / Edit Modal */}
      <ServiceModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingService(null);
        }}
        onSave={handleSaveService}
        initialService={editingService}
        saving={saving}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete monitored service?"
        message={
          deleteTarget
            ? `This will permanently delete "${deleteTarget.name}" along with all of its health check logs and incident records.`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
      />
    </div>
  );
}
