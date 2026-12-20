const TONE_STYLES = {
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  emerald: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  rose: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
  amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  sky: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
};

export default function StatsCard({ title, value, subtitle, icon: Icon, tone = 'neutral', loading = false }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {title}
        </span>
        {Icon && (
          <div className={`rounded-lg p-1.5 ${TONE_STYLES[tone] || TONE_STYLES.neutral}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>

      {loading ? (
        <div className="mt-3 h-7 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      ) : (
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {value}
          </span>
        </div>
      )}

      {subtitle && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      )}
    </div>
  );
}
