import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

const STYLES = {
  success: 'border-emerald-500/30 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/90 dark:text-emerald-100',
  error: 'border-rose-500/30 bg-rose-50 text-rose-900 dark:bg-rose-950/90 dark:text-rose-100',
  info: 'border-sky-500/30 bg-sky-50 text-sky-900 dark:bg-sky-950/90 dark:text-sky-100',
};

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
};

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const Icon = ICONS[toast.type] || Info;

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm">
      <div
        role="status"
        className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-sm ${
          STYLES[toast.type] || STYLES.info
        }`}
      >
        <Icon className="mt-0.5 h-5 w-5 shrink-0" />
        <p className="flex-1 text-sm font-medium">{toast.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded p-0.5 opacity-70 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
