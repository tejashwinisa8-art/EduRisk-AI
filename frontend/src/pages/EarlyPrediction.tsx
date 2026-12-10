import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, AlertTriangle, Download, HeartHandshake, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { AlertBanner, Badge, Card, LoadingState } from '../components/ui/Card';
import { FeatureSchemaItem, PredictionResult } from '../types';

export const EarlyPrediction: React.FC = () => {
  const { schema, algorithm, bumpDataVersion } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'early' | 'grade_informed'>('early');
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schema) return;
    const defaults: Record<string, any> = {};
    [...schema.early_features, ...schema.grade_features].forEach((f: FeatureSchemaItem) => {
      defaults[f.name] = f.default;
    });
    setFormValues(defaults);
  }, [schema]);

  if (!schema) return <LoadingState message="Loading feature schema..." />;

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payloadFeatures = { ...formValues };
      if (mode === 'early') {
        delete payloadFeatures.G1;
        delete payloadFeatures.G2;
      }
      const res = await api.predict({ mode, algorithm, features: payloadFeatures });
      setResult(res);
      bumpDataVersion();
    } catch (err: any) {
      setError(err.message || 'Prediction failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    const payloadFeatures = { ...formValues };
    if (mode === 'early') {
      delete payloadFeatures.G1;
      delete payloadFeatures.G2;
    }
    const res = await fetch('/api/reports/prediction', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, algorithm, features: payloadFeatures }),
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'edurisk_student_prediction_report.pdf';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateIntervention = async () => {
    if (!result) return;
    const actions: string[] = [];
    if (Number(formValues.absences) > 8) actions.push('Establish weekly attendance check-in and barrier review');
    if (Number(formValues.studytime) <= 2) actions.push('Create structured weekly study schedule (+2–3 hrs/week)');
    if (Number(formValues.failures) > 0) actions.push('Assign subject-specific peer tutoring or faculty mentoring');
    if (actions.length === 0) actions.push('Conduct supportive academic advising check-in and progress review');

    await api.createIntervention({
      student_label: `Student Profile #${result.prediction_id || 'New'}`,
      risk_category: result.risk_category,
      actions,
      prediction_id: result.prediction_id || null,
      notes: `Generated from ${result.mode_label} (${(result.fail_probability * 100).toFixed(1)}% estimated fail risk)`,
    });
    navigate('/interventions');
  };

  const activeFields: FeatureSchemaItem[] =
    mode === 'early' ? schema.early_features : [...schema.early_features, ...schema.grade_features];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Academic Risk Prediction</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Predict Pass/Fail probability using either Early features only (Model A) or Grade-Informed features (Model B).
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setMode('early')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'early'
                ? 'bg-blue-900 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Mode A: Early (No G1/G2)
          </button>
          <button
            type="button"
            onClick={() => setMode('grade_informed')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'grade_informed'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Mode B: Grade-Informed (With G1/G2)
          </button>
        </div>
      </div>

      <AlertBanner type="info" title={mode === 'early' ? 'Early Prediction Mode (G1/G2 Strictly Excluded)' : 'Grade-Informed Mode (Includes G1 & G2)'}>
        {mode === 'early'
          ? 'G1 and G2 inputs are disabled and stripped from the request. This simulates predicting academic risk at the start of the term before mid-term grades exist.'
          : 'This mode uses mid-term period grades (G1 and G2) alongside student context features. Useful later in the semester.'}
      </AlertBanner>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
        <Card
          title="Student Feature Profile"
          subtitle={`${activeFields.length} active model inputs`}
          className="lg:col-span-7"
        >
          <form onSubmit={handlePredict} className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {activeFields.map((field) => (
                <div key={field.name} className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {field.label}
                    {(field.name === 'G1' || field.name === 'G2') && (
                      <span className="ml-1.5 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
                        Prior Grade
                      </span>
                    )}
                  </label>
                  {field.type === 'categorical' ? (
                    <select
                      value={formValues[field.name] ?? field.default}
                      onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      {field.options?.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      min={field.min}
                      max={field.max}
                      step={field.step || 1}
                      value={formValues[field.name] ?? field.default}
                      onChange={(e) => setFormValues({ ...formValues, [field.name]: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  )}
                  <p className="text-[10px] text-slate-400">{field.description}</p>
                </div>
              ))}
            </div>

            {error && <AlertBanner type="error">{error}</AlertBanner>}

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
                Run Risk Prediction
              </button>
            </div>
          </form>
        </Card>

        {/* Results */}
        <div className="space-y-4 lg:col-span-5">
          {!result ? (
            <Card title="Prediction Output">
              <div className="py-12 text-center text-xs text-slate-500">
                Configure student attributes and click <strong>Run Risk Prediction</strong> to inspect probabilities,
                confidence, and contributing factors.
              </div>
            </Card>
          ) : (
            <Card
              title="Prediction Output"
              subtitle={`${result.mode_label} • ${result.algorithm_name}`}
              action={
                <button
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </button>
              }
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <div>
                    <div className="text-xs text-slate-500">Predicted Outcome</div>
                    <div className="mt-1 text-2xl font-bold">
                      <span className={result.predicted_outcome === 'Pass' ? 'text-emerald-600' : 'text-rose-600'}>
                        {result.predicted_outcome}
                      </span>
                    </div>
                  </div>
                  <Badge
                    variant={
                      result.risk_category === 'High Risk'
                        ? 'danger'
                        : result.risk_category === 'Moderate Risk'
                        ? 'warning'
                        : 'success'
                    }
                  >
                    {result.risk_category}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
                    <div className="text-[11px] text-slate-500">Pass Prob</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-emerald-600">
                      {(result.pass_probability * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
                    <div className="text-[11px] text-slate-500">Fail Prob</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-rose-600">
                      {(result.fail_probability * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
                    <div className="text-[11px] text-slate-500">Confidence</div>
                    <div className="mt-0.5 font-mono text-base font-bold text-blue-600">
                      {(result.confidence * 100).toFixed(0)}%
                    </div>
                  </div>
                </div>

                {result.uncertainty_warning && (
                  <AlertBanner type="warning" title="Low Confidence / Borderline Prediction">
                    {result.uncertainty_warning}
                  </AlertBanner>
                )}

                {result.out_of_range_warnings.length > 0 && (
                  <AlertBanner type="warning" title="Out-of-Range Input Warning">
                    <ul className="list-disc pl-4">
                      {result.out_of_range_warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </AlertBanner>
                )}

                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Important Contributing Factors
                  </h4>
                  {result.top_factors.length === 0 ? (
                    <p className="text-xs text-slate-500">All inputs match the median baseline profile.</p>
                  ) : (
                    <div className="space-y-2">
                      {result.top_factors.slice(0, 6).map((f) => (
                        <div
                          key={f.feature}
                          className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                        >
                          <div className="flex items-center justify-between font-medium">
                            <span>
                              {f.label}: <span className="font-mono">{String(f.value)}</span>
                            </span>
                            <span
                              className={`font-mono font-semibold ${
                                f.impact_on_pass_prob > 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {f.impact_on_pass_prob > 0 ? '+' : ''}
                              {(f.impact_on_pass_prob * 100).toFixed(1)} pp
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">{f.explanation}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCreateIntervention}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <HeartHandshake className="h-4 w-4" />
                  Send to Intervention Intelligence
                </button>

                <div className="flex items-start gap-2 rounded-lg bg-slate-100 p-3 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-slate-500" />
                  <span>{result.disclaimer}</span>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
