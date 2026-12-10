import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  GitCompare,
  Layers,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { AlertBanner, Badge, Card, ErrorState, LoadingState, MetricCard } from '../components/ui/Card';

export const OverviewDashboard: React.FC = () => {
  const { algorithm, dataVersion } = useApp();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.dashboard(algorithm);
      setData(res);
    } catch (e: any) {
      setError(e.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [algorithm, dataVersion]);

  if (loading) return <LoadingState message="Computing live dataset & model metrics..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const { kpis, pass_fail_distribution, risk_distribution, model_comparison_summary, top_influential_features, recent_predictions, research_highlights, reliability_meter, meta } = data;
  const ma = kpis.model_a_metrics;
  const mb = kpis.model_b_metrics;

  const comparisonChartData = [
    {
      metric: 'Accuracy',
      'Model A (Early)': Number((ma.accuracy * 100).toFixed(1)),
      'Model B (With G1/G2)': mb ? Number((mb.accuracy * 100).toFixed(1)) : 0,
    },
    {
      metric: 'Precision',
      'Model A (Early)': Number((ma.precision * 100).toFixed(1)),
      'Model B (With G1/G2)': mb ? Number((mb.precision * 100).toFixed(1)) : 0,
    },
    {
      metric: 'Recall (Pass)',
      'Model A (Early)': Number((ma.recall * 100).toFixed(1)),
      'Model B (With G1/G2)': mb ? Number((mb.recall * 100).toFixed(1)) : 0,
    },
    {
      metric: 'F1-Score',
      'Model A (Early)': Number((ma.f1_score * 100).toFixed(1)),
      'Model B (With G1/G2)': mb ? Number((mb.f1_score * 100).toFixed(1)) : 0,
    },
    {
      metric: 'Fail Recall',
      'Model A (Early)': Number((ma.fail_recall * 100).toFixed(1)),
      'Model B (With G1/G2)': mb ? Number((mb.fail_recall * 100).toFixed(1)) : 0,
    },
  ];

  const PIE_COLORS = ['#0d9488', '#e11d48'];
  const RISK_COLORS = ['#10b981', '#f59e0b', '#e11d48'];

  return (
    <div className="space-y-6">
      {/* Research Hero Banner */}
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-teal-300">
              <span>RESEARCH EXPERIMENT PLATFORM</span>
              <span>•</span>
              <span>{meta.name}</span>
              {meta.is_demo && (
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-300">
                  Demo Mode (Synthetic Sample)
                </span>
              )}
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
              Early Academic Risk Prediction: Quantifying the Effect of Prior-Grade Features on Model Reliability
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
              Comparing <strong>Model A (Early, without G1 &amp; G2)</strong> against{' '}
              <strong>Model B (Grade-informed, with G1 &amp; G2)</strong> on binary Pass/Fail outcomes (Pass = G3 &ge; 10)
              to evaluate the trade-off between predictive reliability and actionable early intervention.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Link
              to="/comparison"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400"
            >
              <GitCompare className="h-4 w-4" />
              G1/G2 Comparison Lab
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/predict"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <Activity className="h-4 w-4" />
              Predict Student Risk
            </Link>
          </div>
        </div>
      </div>

      {meta.is_demo && (
        <AlertBanner type="warning" title="Demonstration Mode Active">
          You are currently viewing a synthetic UCI-schema sample dataset ({kpis.total_records} records). Upload{' '}
          <code>student-mat.csv</code> or <code>student-por.csv</code> in the{' '}
          <Link to="/dataset" className="underline font-semibold">
            Dataset Explorer
          </Link>{' '}
          to run experiments on real student records.
        </AlertBanner>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Dataset Records"
          value={kpis.total_records}
          subtext={`${kpis.early_feature_count} early features (+ G1/G2)`}
          icon={<Database className="h-5 w-5" />}
          accent="navy"
        />
        <MetricCard
          label="Pass / Fail Split"
          value={`${kpis.pass_percentage}% / ${kpis.fail_percentage}%`}
          subtext={`${kpis.pass_count} Pass • ${kpis.fail_count} Fail (G3 < 10)`}
          icon={<Users className="h-5 w-5" />}
          accent="teal"
        />
        <MetricCard
          label="Model A Accuracy (Early)"
          value={`${(ma.accuracy * 100).toFixed(1)}%`}
          subtext={`P: ${(ma.precision * 100).toFixed(1)}% • R: ${(ma.recall * 100).toFixed(1)}% • F1: ${(ma.f1_score * 100).toFixed(1)}%`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="emerald"
        />
        <MetricCard
          label="Predictions Logged"
          value={kpis.total_predictions}
          subtext={mb ? `Model B Acc: ${(mb.accuracy * 100).toFixed(1)}%` : 'No G1/G2 in dataset'}
          icon={<Layers className="h-5 w-5" />}
          accent="amber"
        />
      </div>

      {/* Charts Row 1: Pass/Fail + Academic Risk + Model A vs B */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Pass vs Fail Distribution" subtitle="Target definition: Pass = G3 >= 10">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pass_fail_distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {pass_fail_distribution.map((_: any, idx: number) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Academic Risk Distribution (Test Split)" subtitle="Model A estimated failure risk tiers">
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={risk_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {risk_distribution.map((_: any, idx: number) => (
                    <Cell key={idx} fill={RISK_COLORS[idx % RISK_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Model Reliability Meter (Separate non-aggregated dimensions) */}
        <Card title="Model Reliability Meter (Model A)" subtitle="Separate reliability dimensions (not a single composite score)">
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Predictive Accuracy</span>
              <span className="font-mono font-semibold">{(reliability_meter.predictive_accuracy * 100).toFixed(1)}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-2 rounded-full bg-blue-600"
                style={{ width: `${Math.min(100, reliability_meter.predictive_accuracy * 100)}%` }}
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Recall for Failing Students</span>
              <span className="font-mono font-semibold">{(reliability_meter.fail_recall * 100).toFixed(1)}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-2 rounded-full bg-teal-600"
                style={{ width: `${Math.min(100, reliability_meter.fail_recall * 100)}%` }}
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-600 dark:text-slate-400">Calibration (Brier Score, lower=better)</span>
              <span className="font-mono font-semibold">{reliability_meter.brier_score.toFixed(4)}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400">Evaluation Sample Size (Stratified Test)</span>
              <span className="font-mono font-semibold">n = {reliability_meter.evaluation_sample_size}</span>
            </div>

            <div className="mt-2 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>False Negative Alert:</strong> {reliability_meter.missed_failures} of{' '}
                {reliability_meter.actual_failures} failing students were predicted as Pass by Model A.
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row 2: Model A vs B & Influential Features */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card
          title="Model A vs Model B Performance (%)"
          subtitle="Quantifying the impact of including G1 and G2"
          action={
            <Link to="/comparison" className="text-xs font-semibold text-blue-600 hover:underline dark:text-teal-400">
              Open Full Lab &rarr;
            </Link>
          }
        >
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Model A (Early)" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                {mb && <Bar dataKey="Model B (With G1/G2)" fill="#0d9488" radius={[4, 4, 0, 0]} />}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Most Influential Non-Grade Features (Model A)"
          subtitle="Permutation importance on stratified test split"
          action={
            <Link to="/explainability" className="text-xs font-semibold text-blue-600 hover:underline dark:text-teal-400">
              Explainable AI &rarr;
            </Link>
          }
        >
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top_influential_features} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="label" width={140} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="importance" fill="#2563eb" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Row: Research Highlights + Recent Prediction Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Live Research Highlights" subtitle="Computed directly from current model evaluation">
          <ul className="space-y-3">
            {research_highlights.map((h: string, i: number) => (
              <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {i === research_highlights.length - 1 ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
                )}
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Recent Prediction Activity" subtitle="Persisted in local SQLite database">
          {recent_predictions.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No predictions logged yet. Run a prediction in{' '}
              <Link to="/predict" className="text-blue-600 underline">
                Early Risk Prediction
              </Link>
              .
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="pb-2 font-medium">Mode</th>
                    <th className="pb-2 font-medium">Outcome</th>
                    <th className="pb-2 font-medium">Pass Prob</th>
                    <th className="pb-2 font-medium">Risk Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recent_predictions.map((p: any) => (
                    <tr key={p.id}>
                      <td className="py-2 font-medium">
                        {p.mode === 'early' ? 'Early (No G1/G2)' : 'Grade-Informed'}
                      </td>
                      <td className="py-2">
                        <Badge variant={p.predicted_outcome === 'Pass' ? 'success' : 'danger'}>
                          {p.predicted_outcome}
                        </Badge>
                      </td>
                      <td className="py-2 font-mono">{(p.pass_probability * 100).toFixed(1)}%</td>
                      <td className="py-2">
                        <Badge
                          variant={
                            p.risk_category === 'High Risk'
                              ? 'danger'
                              : p.risk_category === 'Moderate Risk'
                              ? 'warning'
                              : 'success'
                          }
                        >
                          {p.risk_category}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
