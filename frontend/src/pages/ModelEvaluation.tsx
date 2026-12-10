import React, { useEffect, useState } from 'react';
import { BarChart3, Download, Gauge, ShieldAlert } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { AlertBanner, Badge, Card, ErrorState, LoadingState } from '../components/ui/Card';

export const ModelEvaluation: React.FC = () => {
  const { algorithm, dataVersion } = useApp();
  const [includeGrades, setIncludeGrades] = useState(false);
  const [evalData, setEvalData] = useState<any>(null);
  const [threshold, setThreshold] = useState(0.5);
  const [thresholdData, setThresholdData] = useState<any>(null);
  const [stressScenarios, setStressScenarios] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ev, th, st] = await Promise.all([
        api.evaluation(algorithm, includeGrades),
        api.thresholdEval(threshold, includeGrades, algorithm),
        api.stressTest(algorithm),
      ]);
      setEvalData(ev);
      setThresholdData(th);
      setStressScenarios(st.scenarios || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load model evaluation');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [algorithm, includeGrades, dataVersion]);

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const th = await api.thresholdEval(threshold, includeGrades, algorithm);
        setThresholdData(th);
      } catch {
        // ignore
      }
    }, 100);
    return () => clearTimeout(t);
  }, [threshold, includeGrades, algorithm]);

  if (loading) return <LoadingState message="Running stratified evaluation & algorithm benchmark..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!evalData) return null;

  const algoChart = (evalData.algorithm_comparison || []).map((a: any) => ({
    name: a.algorithm_name.replace(' (RBF)', ''),
    Accuracy: Number((a.accuracy * 100).toFixed(1)),
    'F1-Score': Number((a.f1_score * 100).toFixed(1)),
    'Fail Recall': Number((a.fail_recall * 100).toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Model Evaluation Lab</h1>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{evalData.split_methodology}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIncludeGrades(!includeGrades)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              includeGrades ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            {includeGrades ? 'Evaluating: Model B (With G1/G2)' : 'Evaluating: Model A (Early - No G1/G2)'}
          </button>
          <a
            href={`/api/reports?report_type=evaluation&fmt=pdf&algorithm=${algorithm}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            Export Report
          </a>
        </div>
      </div>

      {/* Supported Algorithms Benchmark */}
      <Card title="Supported Algorithms Comparison" subtitle="Evaluated on identical stratified train/test split">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={algoChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Accuracy" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="F1-Score" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Fail Recall" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="pb-2">Algorithm</th>
                  <th className="pb-2">Acc</th>
                  <th className="pb-2">F1</th>
                  <th className="pb-2">Fail Recall</th>
                  <th className="pb-2">CV Acc (5-fold)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {evalData.algorithm_comparison.map((a: any) => (
                  <tr key={a.algorithm} className={a.algorithm === algorithm ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''}>
                    <td className="py-2 font-medium">{a.algorithm_name}</td>
                    <td className="py-2 font-mono">{(a.accuracy * 100).toFixed(1)}%</td>
                    <td className="py-2 font-mono">{(a.f1_score * 100).toFixed(1)}%</td>
                    <td className="py-2 font-mono">{(a.fail_recall * 100).toFixed(1)}%</td>
                    <td className="py-2 font-mono">
                      {(a.cv_accuracy_mean * 100).toFixed(1)}% ± {(a.cv_accuracy_std * 100).toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      {/* Prediction Threshold Playground */}
      <Card
        title="Prediction Threshold Playground"
        subtitle="Adjust the Pass classification threshold on real test probabilities to balance False Negatives vs False Alarms"
        action={<Gauge className="h-4 w-4 text-teal-600" />}
      >
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Pass Probability Threshold:</span>
              <span className="font-mono text-sm text-blue-700 dark:text-teal-400">{threshold.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.15}
              max={0.85}
              step={0.05}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="mt-2 w-full accent-teal-600"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Raising the Pass threshold requires higher certainty to classify a student as Pass, increasing Fail Recall
              (catching more at-risk students) at the cost of more false alarms.
            </p>
          </div>

          {thresholdData && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-center text-xs">
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-slate-500">Accuracy</div>
                <div className="mt-1 font-mono text-base font-bold">{(thresholdData.accuracy * 100).toFixed(1)}%</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-slate-500">Precision (Pass)</div>
                <div className="mt-1 font-mono text-base font-bold">{(thresholdData.precision * 100).toFixed(1)}%</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-slate-500">Recall (Pass)</div>
                <div className="mt-1 font-mono text-base font-bold">{(thresholdData.recall * 100).toFixed(1)}%</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-slate-500">Fail Recall</div>
                <div className="mt-1 font-mono text-base font-bold text-teal-600">
                  {(thresholdData.fail_recall * 100).toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 dark:border-rose-900 dark:bg-rose-950/30">
                <div className="text-rose-700 dark:text-rose-300">Missed Failures</div>
                <div className="mt-1 font-mono text-base font-bold text-rose-700 dark:text-rose-300">
                  {thresholdData.confusion_matrix.missed_failures} / {thresholdData.confusion_matrix.actual_failures}
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Model Stress Test */}
      <Card
        title="Model Stress Test (High-Risk & Edge Subsets)"
        subtitle="Evaluates where Model A and Model B perform strongly or degrade on targeted student subsets"
        action={<ShieldAlert className="h-4 w-4 text-amber-500" />}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="pb-2">Subset Scenario</th>
                <th className="pb-2">Sample Size (n)</th>
                <th className="pb-2">Actual Fails</th>
                <th className="pb-2">Model A Accuracy</th>
                <th className="pb-2">Model A Fail Recall</th>
                <th className="pb-2">Model B Accuracy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {stressScenarios.map((s) => (
                <tr key={s.scenario}>
                  <td className="py-2 font-medium">{s.scenario}</td>
                  <td className="py-2 font-mono">{s.sample_size}</td>
                  <td className="py-2 font-mono">{s.actual_fail_count}</td>
                  <td className="py-2 font-mono">{(s.model_a_accuracy * 100).toFixed(1)}%</td>
                  <td className="py-2 font-mono">
                    {s.model_a_fail_recall != null ? `${(s.model_a_fail_recall * 100).toFixed(1)}%` : 'N/A'}
                  </td>
                  <td className="py-2 font-mono">
                    {s.model_b_accuracy != null ? `${(s.model_b_accuracy * 100).toFixed(1)}%` : 'N/A'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
