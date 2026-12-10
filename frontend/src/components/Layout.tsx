import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Database,
  FlaskConical,
  GitCompare,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  Menu,
  Moon,
  ShieldCheck,
  Sliders,
  Sun,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useApp } from '../context/AppContext';
import { Badge } from './ui/Card';

const NAV_GROUPS = [
  {
    title: 'Core Analytics',
    items: [
      { to: '/', label: 'Overview Dashboard', icon: LayoutDashboard },
      { to: '/predict', label: 'Early Risk Prediction', icon: Activity },
      { to: '/comparison', label: 'G1/G2 Comparison Lab', icon: GitCompare },
    ],
  },
  {
    title: 'Interpretability & Simulation',
    items: [
      { to: '/explainability', label: 'Explainable AI', icon: BrainCircuit },
      { to: '/simulator', label: 'What-if Simulator', icon: Sliders },
      { to: '/interventions', label: 'Intervention Intelligence', icon: HeartHandshake },
    ],
  },
  {
    title: 'Data & Evaluation',
    items: [
      { to: '/dataset', label: 'Dataset Explorer', icon: Database },
      { to: '/evaluation', label: 'Model Evaluation', icon: BarChart3 },
    ],
  },
  {
    title: 'Research & Governance',
    items: [
      { to: '/insights', label: 'Research Insights', icon: FlaskConical },
      { to: '/transparency', label: 'Transparency & Limits', icon: ShieldCheck },
    ],
  },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, toggleTheme } = useTheme();
  const { datasets, activeDataset, selectDataset, algorithm, setAlgorithm, schema, backendConnected } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-teal-400">
            <GraduationCap className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="truncate">
              <div className="text-sm font-bold tracking-tight text-white">EduRisk AI</div>
              <div className="text-[10px] text-slate-400">Model Reliability Platform</div>
            </div>
          )}
        </div>
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:block"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-blue-600/20 text-teal-300 border border-blue-500/30'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {!collapsed && (
        <div className="border-t border-slate-800 p-3.5 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5 font-medium text-slate-300">
            <BookOpen className="h-3.5 w-3.5 text-teal-400" />
            <span>UCI Student Performance</span>
          </div>
          <p className="mt-1 leading-snug text-slate-500">
            Pass = G3 &ge; 10 | Fail = G3 &lt; 10
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 bg-slate-900 text-slate-100 transition-all duration-200 lg:block ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 bg-slate-900 text-slate-100">{navContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)}>
            <button className="m-4 rounded-lg bg-slate-900 p-2 text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/90 lg:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 lg:hidden dark:border-slate-700 dark:text-slate-300"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    Predict Early. Understand Risk. Improve Decisions.
                  </span>
                  {activeDataset?.is_demo ? (
                    <Badge variant="warning">Demo Mode: Synthetic Sample</Badge>
                  ) : activeDataset ? (
                    <Badge variant="success">Real Dataset Active</Badge>
                  ) : null}
                  {!backendConnected && <Badge variant="danger">Backend Disconnected</Badge>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Dataset Selector */}
              {datasets.length > 0 && (
                <select
                  aria-label="Active Dataset"
                  value={activeDataset?.id || ''}
                  onChange={(e) => selectDataset(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {datasets.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.rows} rows)
                    </option>
                  ))}
                </select>
              )}

              {/* Algorithm Selector */}
              {schema && (
                <select
                  aria-label="Model Algorithm"
                  value={algorithm}
                  onChange={(e) => setAlgorithm(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {Object.entries(schema.supported_algorithms).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              )}

              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Toggle light/dark theme"
              >
                {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
};
