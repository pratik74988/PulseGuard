import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';

const INITIAL_FORM = {
  name: '',
  url: '',
  environment: 'Production',
  expectedStatus: 200,
  monitoringEnabled: true,
  checkIntervalMinutes: 5,
  failureThreshold: 1,
};

function validateForm(values) {
  const errs = {};
  if (!values.name.trim()) {
    errs.name = 'Service name is required.';
  } else if (values.name.trim().length > 120) {
    errs.name = 'Service name cannot exceed 120 characters.';
  }

  if (!values.url.trim()) {
    errs.url = 'Endpoint URL is required.';
  } else {
    try {
      const parsed = new URL(values.url.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        errs.url = 'URL must start with http:// or https://.';
      }
    } catch {
      errs.url = 'Enter a valid HTTP/HTTPS URL.';
    }
  }

  const code = Number(values.expectedStatus);
  if (!Number.isInteger(code) || code < 100 || code > 599) {
    errs.expectedStatus = 'Expected status must be an integer between 100 and 599.';
  }
  const interval = Number(values.checkIntervalMinutes);
  if (!Number.isInteger(interval) || interval < 1 || interval > 1440) {
    errs.checkIntervalMinutes = 'Check interval must be between 1 and 1440 minutes.';
  }
  const threshold = Number(values.failureThreshold);
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 10) {
    errs.failureThreshold = 'Failure threshold must be between 1 and 10.';
  }

  return errs;
}

export default function ServiceModal({ isOpen, onClose, onSave, initialService = null, saving = false }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  const isEditing = Boolean(initialService);

  useEffect(() => {
    if (isOpen) {
      if (initialService) {
        setForm({
          name: initialService.name || '',
          url: initialService.url || '',
          environment: initialService.environment || 'Production',
          expectedStatus: initialService.expectedStatus ?? 200,
          monitoringEnabled: initialService.monitoringEnabled !== false,
          checkIntervalMinutes: initialService.checkIntervalMinutes ?? 5,
          failureThreshold: initialService.failureThreshold ?? 1,
        });
      } else {
        setForm(INITIAL_FORM);
      }
      setErrors({});
    }
  }, [isOpen, initialService]);

  if (!isOpen) return null;

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const payload = {
      name: form.name.trim(),
      url: form.url.trim(),
      environment: form.environment,
      expectedStatus: Number(form.expectedStatus),
      monitoringEnabled: form.monitoringEnabled,
      checkIntervalMinutes: Number(form.checkIntervalMinutes),
      failureThreshold: Number(form.failureThreshold),
    };

    try {
      await onSave(payload);
    } catch (apiErr) {
      if (apiErr?.errors?.length) {
        const mapped = {};
        for (const item of apiErr.errors) {
          mapped[item.field] = item.message;
        }
        setErrors(mapped);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="service-modal-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 id="service-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
            {isEditing ? 'Edit Monitored Service' : 'Add Monitored Service'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 px-6 py-5">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Service Name
            </label>
            <input
              type="text"
              value={form.name}
              onChange={handleChange('name')}
              placeholder="e.g., Payments API"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-500">{errors.name}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Endpoint URL
            </label>
            <input
              type="url"
              value={form.url}
              onChange={handleChange('url')}
              placeholder="https://api.example.com/health"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            {errors.url && <p className="mt-1 text-xs text-rose-500">{errors.url}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Environment
              </label>
              <select
                value={form.environment}
                onChange={handleChange('environment')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="Production">Production</option>
                <option value="Staging">Staging</option>
                <option value="Development">Development</option>
              </select>
              {errors.environment && <p className="mt-1 text-xs text-rose-500">{errors.environment}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Expected HTTP Status
              </label>
              <input
                type="number"
                min="100"
                max="599"
                value={form.expectedStatus}
                onChange={handleChange('expectedStatus')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              {errors.expectedStatus && (
                <p className="mt-1 text-xs text-rose-500">{errors.expectedStatus}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Check Interval
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  max="1440"
                  value={form.checkIntervalMinutes}
                  onChange={handleChange('checkIntervalMinutes')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 pr-16 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  minutes
                </span>
              </div>
              {errors.checkIntervalMinutes && (
                <p className="mt-1 text-xs text-rose-500">{errors.checkIntervalMinutes}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Failures Before Incident
              </label>
              <input
                type="number"
                min="1"
                max="10"
                value={form.failureThreshold}
                onChange={handleChange('failureThreshold')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              {errors.failureThreshold && (
                <p className="mt-1 text-xs text-rose-500">{errors.failureThreshold}</p>
              )}
            </div>
          </div>

          <label className="flex items-center gap-3 rounded-lg border border-slate-200 px-3.5 py-3 dark:border-slate-800">
            <input
              type="checkbox"
              checked={form.monitoringEnabled}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, monitoringEnabled: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>
              <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                Enable scheduled monitoring
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Automatically check this endpoint in the background.
              </span>
            </span>
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? 'Save Changes' : 'Add Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
