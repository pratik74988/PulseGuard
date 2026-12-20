import { useState } from 'react';
import { CheckCircle2, Clock, Loader2, Send } from 'lucide-react';

const STATUS_STYLE = {
  Investigating: 'bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-400',
  Identified: 'bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-400',
  Resolved: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
};

const DOT_STYLE = {
  Investigating: 'bg-rose-500',
  Identified: 'bg-amber-500',
  Resolved: 'bg-emerald-500',
};

export default function IncidentTimeline({ incident, onUpdate, updating = false }) {
  const [message, setMessage] = useState('');
  const [nextStatus, setNextStatus] = useState(incident.status);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Please enter an investigation note or status update.');
      return;
    }
    setError('');
    await onUpdate(incident._id, {
      message: message.trim(),
      status: nextStatus,
    });
    setMessage('');
  };

  const sortedUpdates = [...(incident.updates || [])].sort(
    (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
  );

  return (
    <div className="space-y-5 border-t border-slate-200 pt-4 dark:border-slate-800">
      <form onSubmit={handleSubmit} className="space-y-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (error) setError('');
            }}
            placeholder="Post investigation update or resolution note..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />

          <select
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="Investigating">Investigating</option>
            <option value="Identified">Identified</option>
            <option value="Resolved">Resolved</option>
          </select>

          <button
            type="submit"
            disabled={updating}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
          >
            {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Post Update</span>
          </button>
        </div>
        {error && <p className="text-xs text-rose-500">{error}</p>}
      </form>

      <div className="relative space-y-4 pl-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-slate-200 dark:before:bg-slate-800">
        {sortedUpdates.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No updates recorded yet.</p>
        ) : (
          sortedUpdates.map((entry, idx) => (
            <div key={entry._id || idx} className="relative">
              <span
                className={`absolute -left-5 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-slate-900 ${
                  DOT_STYLE[entry.status] || 'bg-slate-400'
                }`}
              />
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                    STATUS_STYLE[entry.status] || STATUS_STYLE.Investigating
                  }`}
                >
                  {entry.status === 'Resolved' && <CheckCircle2 className="h-3 w-3" />}
                  {entry.status}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <Clock className="h-3 w-3" />
                  {new Date(entry.timestamp).toLocaleString()}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {entry.message}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
