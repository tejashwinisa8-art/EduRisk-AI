import React, { useEffect, useState } from 'react';
import { Clock, Download, GitCompare, Info, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { AlertBanner, Badge, Card, ErrorState, LoadingState } from '../components/ui/Card';
import { ComparisonResponse } from '../types';

export const ComparisonLab: React.FC = () => {
  const { algorithm, dataVersion } = useApp();
  const [data, setData] = useState<ComparisonResponse | null>(null);
  const [includeGrades, setIncludeGrades] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.comparison(algorithm);
      setData(res);
    } catch (e: any) {
      setError(e.message || 'Failed to load comparison');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [algorithm, dataVersion]);

  if (loading) return <LoadingState message="Training & evaluating Model A (Early) vs Model B (With G1/G2)..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const ma = data.model_a;
  const mb = data.model_b;
  const activeSide = includeGrades && mb ? mb : ma;
  const deltas = data.deltas_percentage_points;

  const metricRows = [
    { label: 'Accuracy', key: 'accuracy' },
    { label: 'Precision (Pass)', key: 'precision' },
    { label: 'Recall (Pass)', key: 'recall' },
    { label: 'F1-Score (Pass)', key: 'f1_score' },
    { label: 'Fail Recall (At-Risk)', key: 'fail_recall' },
    { label: 'ROC-AUC', key: 'roc_auc' },
  ];

  const barData = metricRows.map((r) => ({
    metric: r.label,
    'Model A (No G1/G2)': Number((((ma.metrics as any)[r.key] ?? 0) * 100).toFixed(1)),
    'Model B (With G1/G2)': mb ? Number((((mb.metrics as any)[r.key] ?? 0) * 100).toFixed(1)) : 0,
  }));

  const tradeoffData = [
    {
      stage: 'Stage 1: Term Start (Model A)',
      accuracy: Number((ma.metrics.accuracy * 100).toFixed(1)),
      interventionLeadTime: 100,
    },
    ...(mb
      ? [
          {
            stage: 'Stage 2–3: Mid-Term G1/G2 (Model B)',
            accuracy: Number((mb.metrics.accuracy * 100).toFixed(1)),
            interventionLeadTime: 25,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-teal-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">G1/G2 Comparison Lab</h1>
            <Badge variant="info">Signature Research Experiment</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Side-by-side evaluation on identical stratified train (n={data.train_size}) and test (n={data.test_size}) splits using{' '}
            <strong>{data.algorithm_name}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Interactive Toggle */}
          <button
            type="button"
            onClick={() => mb && setIncludeGrades(!includeGrades)}
            disabled={!mb}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
              includeGrades
                ? 'border-teal-600 bg-teal-600 text-white'
                : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
            }`}
          >
            <span>Include previous grades:</span>
            <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono">
              {includeGrades ? 'ON (Model B)' : 'OFF (Model A)'}
            </span>
          </button>

          <a
            href={`/api/reports?report_type=comparison&fmt=pdf&algorithm=${algorithm}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </a>
          <a
            href={`/api/reports?report_type=comparison&fmt=csv&algorithm=${algorithm}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </a>
        </div>
      </div>

      {/* Active Toggle Spotlight */}
      <Card
        title={`Active Toggle View: ${activeSide.name}`}
        subtitle={`${activeSide.features_count} features • Stratified test set n=${data.test_size}`}
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {metricRows.map((r) => {
            const val = (activeSide.metrics as any)[r.key];
            return (
              <div key={r.key} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-[11px] text-slate-500">{r.label}</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                  {val !== null && val !== undefined ? `${(val * 100).toFixed(1)}%` : 'N/A'}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Side-by-Side Comparison Table + Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Side-by-Side Metric Comparison" subtitle="Performance delta when adding G1 & G2">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="pb-2 font-medium">Metric</th>
                  <th className="pb-2 font-medium">Model A (Early)</th>
                  <th className="pb-2 font-medium">Model B (With G1/G2)</th>
                  <th className="pb-2 font-medium">Delta (B - A)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {metricRows.map((r) => {
                  const va = (ma.metrics as any)[r.key];
                  const vb = mb ? (mb.metrics as any)[r.key] : null;
                  const d = deltas[r.key];
                  return (
                    <tr key={r.key}>
                      <td className="py-2.5 font-medium">{r.label}</td>
                      <td className="py-2.5 font-mono">{va != null ? `${(va * 100).toFixed(1)}%` : 'N/A'}</td>
                      <td className="py-2.5 font-mono">{vb != null ? `${(vb * 100).toFixed(1)}%` : 'N/A'}</td>
                      <td className="py-2.5 font-mono">
                        {d != null ? (
                          <span className={d >= 0 ? 'text-teal-600 font-semibold' : 'text-rose-600 font-semibold'}>
                            {d >= 0 ? '+' : ''}
                            {d.toFixed(1)} pp
                          </span>
                        ) : (
                          'N/A'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Visual Metric Comparison (%)" subtitle="Model A vs Model B across core metrics">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Model A (No G1/G2)" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                {mb && <Bar dataKey="Model B (With G1/G2)" fill="#0d9488" radius={[4, 4, 0, 0]} />}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Confusion Matrices */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[
          { title: 'Model A Confusion Matrix (Early - No G1/G2)', cm: ma.confusion_matrix },
          ...(mb ? [{ title: 'Model B Confusion Matrix (With G1/G2)', cm: mb.confusion_matrix }] : []),
        ].map((item, idx) => (
          <Card key={idx} title={item.title} subtitle="Rows = Actual Outcome, Columns = Predicted Outcome">
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div />
              <div className="font-semibold text-slate-500">Pred Fail</div>
              <div className="font-semibold text-slate-500">Pred Pass</div>

              <div className="flex items-center justify-end pr-2 font-semibold text-slate-500">Actual Fail</div>
              <div className="rounded-lg bg-emerald-50 p-3 font-mono font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                {item.cm.actual_fail_pred_fail}
                <div className="text-[10px] font-normal">True Risk Caught</div>
              </div>
              <div className="rounded-lg bg-rose-50 p-3 font-mono font-bold text-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
                {item.cm.actual_fail_pred_pass}
                <div className="text-[10px] font-normal">Missed Failure (FN)</div>
              </div>

              <div className="flex items-center justify-end pr-2 font-semibold text-slate-500">Actual Pass</div>
              <div className="rounded-lg bg-amber-50 p-3 font-mono font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                {item.cm.actual_pass_pred_fail}
                <div className="text-[10px] font-normal">False Alarm</div>
              </div>
              <div className="rounded-lg bg-blue-50 p-3 font-mono font-bold text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
                {item.cm.actual_pass_pred_pass}
                <div className="text-[10px] font-normal">True Pass</div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* ROC & PR Curves */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="ROC Curve (Active Toggle Model)" subtitle={`ROC-AUC: ${activeSide.metrics.roc_auc ?? 'N/A'}`}>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={activeSide.roc_curve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="fpr" type="number" domain={[0, 1]} tick={{ fontSize: 11 }} label={{ value: 'FPR', position: 'insideBottom', offset: -2, fontSize: 11 }} />
                <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 11 }} label={{ value: 'TPR', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="tpr" stroke="#0d9488" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Precision-Recall Curve (Fail Class)" subtitle="Precision vs Recall for identifying at-risk students">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={activeSide.pr_curve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="recall" type="number" domain={[0, 1]} tick={{ fontSize: 11 }} />
                <YAxis type="number" domain={[0, 1]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="precision" stroke="#1e3a8a" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* The Early Prediction Trade-off + Temporal Prediction Audit */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card
          title="The Early Prediction Trade-off"
          subtitle="Why higher accuracy does not automatically mean greater practical usefulness"
        >
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tradeoffData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="accuracy" name="Predictive Accuracy (%)" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="interventionLeadTime" name="Intervention Lead Time (%)" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <li>• <strong>Why previous grades make prediction easier:</strong> G1 and G2 directly measure mastery in the same course and correlate strongly with G3.</li>
            <li>• <strong>Why excluding G1/G2 is more useful early:</strong> Early prediction flags at-risk students at term start before mid-term failure occurs.</li>
            <li>• <strong>Utility vs Accuracy:</strong> A 90% accurate model available in week 12 may be less actionable than a 72% accurate model in week 1.</li>
          </ul>
        </Card>

        <Card title="Temporal Prediction Audit & Target Leakage" subtitle="When information becomes available across the semester">
          <div className="space-y-3">
            {[
              { stage: '1. Term Start (Week 1)', info: 'Demographics, study habits, past failures, family/school support', model: 'Model A (Early)' },
              { stage: '2. First Period (G1)', info: 'First-period exam & coursework grade becomes available', model: 'Intermediate' },
              { stage: '3. Second Period (G2)', info: 'Second-period grade becomes available', model: 'Model B (Grade-Informed)' },
              { stage: '4. Final Grade (G3)', info: 'Target outcome (Pass >= 10, Fail < 10) — strictly excluded from inputs', model: 'Ground Truth Target' },
            ].map((t, i) => (
              <div key={i} className="flex items-start gap-3 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                <Clock className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center justify-between font-semibold">
                    <span>{t.stage}</span>
                    <Badge variant={i === 3 ? 'danger' : i === 0 ? 'info' : 'neutral'}>{t.model}</Badge>
                  </div>
                  <p className="mt-0.5 text-slate-500">{t.info}</p>
                </div>
              </div>
            ))}
            <AlertBanner type="info" title="Are G1 and G2 Target Leakage?">
              G1 and G2 are <strong>not automatically target leakage</strong>: whether they constitute leakage depends on
              when the prediction is intended to happen. For end-of-term forecasting after mid-terms, G1/G2 are valid
              observable features. For start-of-term early warning, including G1/G2 would be temporal leakage because
              those grades do not yet exist.
            </AlertBanner>
          </div>
        </Card>
      </div>
    </div>
  );
};
