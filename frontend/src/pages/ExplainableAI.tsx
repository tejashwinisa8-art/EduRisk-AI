import React, { useEffect, useState } from 'react';
import { BrainCircuit } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { AlertBanner, Card, ErrorState, LoadingState } from '../components/ui/Card';

export const ExplainableAI: React.FC = () => {
  const { algorithm, dataVersion, schema } = useApp();
  const [importanceData, setImportanceData] = useState<any>(null);
  const [recentPreds, setRecentPreds] = useState<any[]>([]);
  const [selectedPred, setSelectedPred] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [imp, rec] = await Promise.all([api.featureImportance(algorithm), api.recentPredictions(10)]);
      setImportanceData(imp);
      setRecentPreds(rec.predictions || []);
      if (rec.predictions?.length > 0) {
        setSelectedPred(rec.predictions[0]);
      } else if (schema) {
        // Run a sample explanation if none logged yet
        const defaults: Record<string, any> = {};
        schema.early_features.forEach((f: any) => (defaults[f.name] = f.default));
        defaults.absences = 12;
        defaults.failures = 1;
        defaults.studytime = 1;
        const sample = await api.predict({ mode: 'early', algorithm, features: defaults });
        setSelectedPred(sample);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to load explainability data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [algorithm, dataVersion, schema]);

  if (loading) return <LoadingState message="Computing permutation importance & local explanations..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!importanceData) return null;

  const localFactors = (selectedPred?.top_factors || []).map((f: any) => ({
    label: f.label,
    impact: Number((f.impact_on_pass_prob * 100).toFixed(2)),
    explanation: f.explanation,
  }));

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-5 w-5 text-blue-600" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Explainable AI (XAI)</h1>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Global permutation importance ({importanceData.method}) and individual prediction feature contributions.
        </p>
      </div>

      <AlertBanner type="info" title="Interpretability & Causation Notice">
        {importanceData.disclaimer}
      </AlertBanner>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card
          title="Model A Global Importance (Early - No G1/G2)"
          subtitle="Non-grade predictors ranked by F1 drop under permutation"
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={importanceData.model_a_importance.slice(0, 10)} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="label" width={145} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="importance" fill="#1e3a8a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Model B Global Importance (With G1/G2)"
          subtitle="Observe how prior grades G1/G2 dominate importance when included"
        >
          {importanceData.model_b_importance.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">
              G1/G2 columns are not present in the active dataset.
            </div>
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={importanceData.model_b_importance.slice(0, 10)} layout="vertical" margin={{ left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="label" width={145} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="importance" fill="#0d9488" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Individual Prediction Explanation */}
      <Card
        title="Individual Prediction Feature Contributions"
        subtitle="Positive values increase estimated Pass probability; negative values indicate risk factors"
        action={
          recentPreds.length > 0 && (
            <select
              value={selectedPred?.id || ''}
              onChange={(e) => {
                const found = recentPreds.find((p) => String(p.id) === e.target.value);
                if (found) setSelectedPred(found);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {recentPreds.map((p) => (
                <option key={p.id} value={p.id}>
                  Prediction #{p.id} ({p.predicted_outcome} • {(p.pass_probability * 100).toFixed(0)}%)
                </option>
              ))}
            </select>
          )
        }
      >
        {localFactors.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No significant feature deviations from the median student profile.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={localFactors} layout="vertical" margin={{ left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} unit=" pp" />
                  <YAxis type="category" dataKey="label" width={145} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="impact" radius={[0, 4, 4, 0]}>
                    {localFactors.map((entry: any, idx: number) => (
                      <Cell key={idx} fill={entry.impact >= 0 ? '#10b981' : '#e11d48'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Plain-Language Explanation
              </h4>
              {localFactors.map((f: any, i: number) => (
                <div
                  key={i}
                  className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300"
                >
                  {f.explanation}
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
