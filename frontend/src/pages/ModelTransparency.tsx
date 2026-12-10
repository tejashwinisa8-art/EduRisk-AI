import React, { useEffect, useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { AlertBanner, Badge, Card, ErrorState, LoadingState } from '../components/ui/Card';
import { ExperimentRecord } from '../types';

export const ModelTransparency: React.FC = () => {
  const { algorithm, dataVersion } = useApp();
  const [subgroups, setSubgroups] = useState<any[]>([]);
  const [experiments, setExperiments] = useState<ExperimentRecord[]>([]);
  const [expName, setExpName] = useState('');
  const [expIncludeGrades, setExpIncludeGrades] = useState(false);
  const [expSeed, setExpSeed] = useState(42);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sub, exp] = await Promise.all([api.subgroups(algorithm), api.listExperiments()]);
      setSubgroups(sub.subgroups || []);
      setExperiments(exp.experiments || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load transparency data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [algorithm, dataVersion]);

  const handleSaveExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expName.trim()) return;
    await api.createExperiment({
      name: expName.trim(),
      algorithm,
      include_grades: expIncludeGrades,
      random_seed: expSeed,
      test_size: 0.2,
      notes: 'Logged from Model Transparency & Reproducibility',
    });
    setExpName('');
    await load();
  };

  if (loading) return <LoadingState message="Loading subgroup fairness & reproducibility logs..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-blue-600" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Model Transparency & Limitations</h1>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Methodology documentation, subgroup performance audit, fairness & privacy considerations, and experiment reproducibility.
        </p>
      </div>

      {/* Methodology & Limitations Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Dataset, Target & Methodology">
          <dl className="space-y-2.5 text-xs">
            <div>
              <dt className="font-semibold text-slate-900 dark:text-white">Dataset Source</dt>
              <dd className="text-slate-600 dark:text-slate-300">
                UCI Student Performance Dataset (Portuguese secondary school Mathematics &amp; Portuguese courses; or synthetic demo mode when no CSV is loaded).
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900 dark:text-white">Target Definition</dt>
              <dd className="text-slate-600 dark:text-slate-300">
                Binary classification: Pass = G3 &ge; 10, Fail = G3 &lt; 10. G3 is strictly excluded from all input pipelines.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900 dark:text-white">Leakage-Free Splitting</dt>
              <dd className="text-slate-600 dark:text-slate-300">
                Stratified 80/20 train/test split. Imputation, scaling, and one-hot encoding are fit strictly on training folds.
              </dd>
            </div>
          </dl>
        </Card>

        <Card title="Intended Use, Fairness & Privacy">
          <dl className="space-y-2.5 text-xs">
            <div>
              <dt className="font-semibold text-slate-900 dark:text-white">Intended Use</dt>
              <dd className="text-slate-600 dark:text-slate-300">
                Research on early-warning reliability and supportive academic advising. Not intended for punitive action or automated grading.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900 dark:text-white">Bias &amp; Fairness Concerns</dt>
              <dd className="text-slate-600 dark:text-slate-300">
                Demographic and socioeconomic features (e.g., parental education, internet access) can reflect structural inequities rather than student ability.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-900 dark:text-white">Data Privacy</dt>
              <dd className="text-slate-600 dark:text-slate-300">
                All records are anonymized; no names or personal identifiers are stored in SQLite.
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Subgroup Performance Analysis */}
      <Card
        title="Subgroup Performance Analysis (Stratified Test Split)"
        subtitle="Groups with n < 30 are explicitly flagged as small/unreliable"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="pb-2">Attribute</th>
                <th className="pb-2">Subgroup</th>
                <th className="pb-2">Sample (n)</th>
                <th className="pb-2">Model A Acc</th>
                <th className="pb-2">Model A Fail Recall</th>
                <th className="pb-2">Model B Acc</th>
                <th className="pb-2">Reliability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {subgroups.map((s, i) => (
                <tr key={i}>
                  <td className="py-2 font-mono">{s.attribute}</td>
                  <td className="py-2 font-semibold">{s.subgroup}</td>
                  <td className="py-2 font-mono">{s.sample_size}</td>
                  <td className="py-2 font-mono">{(s.model_a_accuracy * 100).toFixed(1)}%</td>
                  <td className="py-2 font-mono">
                    {s.model_a_fail_recall != null ? `${(s.model_a_fail_recall * 100).toFixed(1)}%` : 'N/A'}
                  </td>
                  <td className="py-2 font-mono">
                    {s.model_b_accuracy != null ? `${(s.model_b_accuracy * 100).toFixed(1)}%` : 'N/A'}
                  </td>
                  <td className="py-2">
                    {s.reliable_sample ? (
                      <Badge variant="success">n &ge; 30</Badge>
                    ) : (
                      <Badge variant="warning">Small Sample (n &lt; 30)</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Experiment Reproducibility */}
      <Card title="Experiment Reproducibility Log" subtitle="Save and compare reproducible experiment configurations in SQLite">
        <form onSubmit={handleSaveExperiment} className="mb-4 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium mb-1">Experiment Name</label>
            <input
              value={expName}
              onChange={(e) => setExpName(e.target.value)}
              placeholder="e.g., RF Early Baseline Seed 42"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Grades</label>
            <select
              value={expIncludeGrades ? 'yes' : 'no'}
              onChange={(e) => setExpIncludeGrades(e.target.value === 'yes')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="no">Model A (No G1/G2)</option>
              <option value="yes">Model B (With G1/G2)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Seed</label>
            <input
              type="number"
              value={expSeed}
              onChange={(e) => setExpSeed(Number(e.target.value))}
              className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Save Experiment
          </button>
        </form>

        {experiments.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">No saved experiments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="pb-2">Name</th>
                  <th className="pb-2">Dataset</th>
                  <th className="pb-2">Algorithm</th>
                  <th className="pb-2">G1/G2</th>
                  <th className="pb-2">Seed</th>
                  <th className="pb-2">Acc</th>
                  <th className="pb-2">F1</th>
                  <th className="pb-2">ROC-AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {experiments.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2 font-medium">{e.name}</td>
                    <td className="py-2">{e.dataset_version}</td>
                    <td className="py-2 font-mono">{e.algorithm}</td>
                    <td className="py-2">
                      <Badge variant={e.include_grades ? 'info' : 'neutral'}>
                        {e.include_grades ? 'Included' : 'Excluded'}
                      </Badge>
                    </td>
                    <td className="py-2 font-mono">{e.random_seed}</td>
                    <td className="py-2 font-mono">{(e.accuracy * 100).toFixed(1)}%</td>
                    <td className="py-2 font-mono">{(e.f1_score * 100).toFixed(1)}%</td>
                    <td className="py-2 font-mono">{e.roc_auc != null ? e.roc_auc.toFixed(3) : 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
