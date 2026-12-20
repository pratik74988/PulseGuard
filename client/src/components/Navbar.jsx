import { NavLink } from 'react-router-dom';
import { Activity, AlertTriangle, LayoutDashboard, Moon, Sun } from 'lucide-react';

export default function Navbar({ darkMode, onToggleTheme, activeIncidents = 0 }) {
  const linkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
        : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <NavLink to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/20">
            <Activity className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              PulseGuard
            </span>
            <p className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:block">
              API Uptime &amp; Incident Tracker
            </p>
          </div>
        </NavLink>

        <nav className="flex items-center gap-1 sm:gap-2">
          <NavLink to="/" end className={linkClass}>
            <LayoutDashboard className="h-4 w-4" />
            <span>Dashboard</span>
          </NavLink>

          <NavLink to="/incidents" className={linkClass}>
            <AlertTriangle className="h-4 w-4" />
            <span>Incidents</span>
            {activeIncidents > 0 && (
              <span className="ml-0.5 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
                {activeIncidents}
              </span>
            )}
          </NavLink>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="ml-2 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </nav>
      </div>
    </header>
  );
}
