import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Toast from './components/Toast.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ServiceDetail from './pages/ServiceDetail.jsx';
import Incidents from './pages/Incidents.jsx';

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('pulseguard_theme');
    return saved ? saved === 'dark' : true;
  });
  const [activeIncidents, setActiveIncidents] = useState(0);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('pulseguard_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const notify = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleSummaryChange = useCallback((summary) => {
    if (summary && typeof summary.activeIncidents === 'number') {
      setActiveIncidents(summary.activeIncidents);
    }
  }, []);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <Navbar
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((prev) => !prev)}
          activeIncidents={activeIncidents}
        />

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Routes>
            <Route
              path="/"
              element={
                <Dashboard
                  onNotify={notify}
                  onSummaryChange={handleSummaryChange}
                />
              }
            />
            <Route
              path="/services/:id"
              element={<ServiceDetail onNotify={notify} />}
            />
            <Route
              path="/incidents"
              element={
                <Incidents
                  onNotify={notify}
                  onIncidentCountChange={setActiveIncidents}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    </BrowserRouter>
  );
}
