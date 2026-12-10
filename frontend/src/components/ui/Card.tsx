import React from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';

export const Card: React.FC<{
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, children, className = '' }) => (
  <div
    className={`rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900 ${className}`}
  >
    {(title || action) && (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
        <div>
          {title && <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>}
          {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        {action && <div>{action}</div>}
      </div>
    )}
    <div className="p-5">{children}</div>
  </div>
);

export const MetricCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  accent?: 'navy' | 'teal' | 'emerald' | 'amber' | 'rose';
}> = ({ label, value, subtext, icon, accent = 'navy' }) => {
  const accentStyles: Record<string, string> = {
    navy: 'border-l-blue-700 dark:border-l-blue-500',
    teal: 'border-l-teal-600 dark:border-l-teal-400',
    emerald: 'border-l-emerald-600 dark:border-l-emerald-400',
    amber: 'border-l-amber-600 dark:border-l-amber-400',
    rose: 'border-l-rose-600 dark:border-l-rose-400',
  };

  return (
    <div
      className={`rounded-xl border border-slate-200 border-l-4 ${accentStyles[accent]} bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{value}</p>
          {subtext && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtext}</p>}
        </div>
        {icon && (
          <div className="rounded-lg bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
};

export const Badge: React.FC<{
  variant?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  children: React.ReactNode;
}> = ({ variant = 'neutral', children }) => {
  const styles: Record<string, string> = {
    neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    success: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    warning: 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    danger: 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    info: 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
  };
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${styles[variant]}`}>
      {children}
    </span>
  );
};

export const AlertBanner: React.FC<{
  type?: 'info' | 'warning' | 'error' | 'success';
  title?: string;
  children: React.ReactNode;
}> = ({ type = 'info', title, children }) => {
  const styles = {
    info: 'border-blue-200 bg-blue-50/70 text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200',
    warning: 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
    error: 'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200',
    success: 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
  };
  const icons = {
    info: <Info className="h-4 w-4 shrink-0" />,
    warning: <AlertCircle className="h-4 w-4 shrink-0" />,
    error: <AlertCircle className="h-4 w-4 shrink-0" />,
    success: <CheckCircle2 className="h-4 w-4 shrink-0" />,
  };
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs leading-relaxed ${styles[type]}`}>
      <div className="mt-0.5">{icons[type]}</div>
      <div>
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
};

export const LoadingState: React.FC<{ message?: string }> = ({ message = 'Loading analytics...' }) => (
  <div className="flex flex-col items-center justify-center py-16 text-slate-500 dark:text-slate-400">
    <Loader2 className="h-7 w-7 animate-spin text-blue-600 dark:text-blue-400" />
    <p className="mt-3 text-sm font-medium">{message}</p>
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-900 dark:bg-rose-950/30">
    <AlertCircle className="mx-auto h-8 w-8 text-rose-600 dark:text-rose-400" />
    <p className="mt-2 text-sm font-semibold text-rose-900 dark:text-rose-200">Failed to load data</p>
    <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">{message}</p>
    {onRetry && (
      <button
        onClick={onRetry}
        className="mt-4 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
      >
        Retry
      </button>
    )}
  </div>
);
