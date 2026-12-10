import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw, Sliders } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { AlertBanner, Badge, Card, LoadingState } from '../components/ui/Card';

export const WhatIfSimulator: React.FC = () => {
  const { schema, algorithm } = useApp();
  const [mode, setMode] = useState<'early' | 'grade_informed'>('early');
  const [orig, setOrig] = useState<Record<string, any>>({});
  const [mod, setMod] = useState<Record<string, any>>({});
  const [simResult, setSimResult] = useState<any>(null);
  const [savedScenarios, setSavedScenarios] = useState<any[]>([]);

  useEffect(() => {
    if (!schema) return;
    const base: Record<string, any> = {};
    [...schema.early_features, ...schema.grade_features].forEach((f: any) => {
      base[f.name] = f.default;
    });
    base.studytime = 2;
    base.absences = 10;
    base.failures = 1;
    setOrig(base);
    setMod({ ...base, studytime: 3, absences: 2 });
  }, [schema]);

  useEffect(() => {
    if (Object.keys(orig).length === 0) return;
    const timer = setTimeout(async () => {
      try {
        const res = await api.simulate({
          mode,
          algorithm,
          original_features: orig,
          modified_features: mod,
        });
        setSimResult(res);
      } catch {
        // ignore transient
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [orig, mod, mode, algorithm]);

  if (!schema) return <LoadingState message="Initializing simulator..." />;

  const handleReset = () => setMod({ ...orig });

  const handleSaveScenario = () => {
    if (!simResult) return;
    setSavedScenarios((prev) => [
      {
        id: prev.length + 1,
        studytime: mod.studytime,
        absences: mod.absences,
        failures: mod.failures,
        internet: mod.internet,
        schoolsup: mod.schoolsup,
        passProb: (simResult.modified.pass_probability * 100).toFixed(1),
        delta: (simResult.pass_probability_delta * 100).toFixed(1),
        outcome: simResult.modified.predicted_outcome,
      },
      ...prev,
    ]);
  };

  const chartData = simResult
    ? [
        {
          scenario: 'Original Profile',
          'Pass Probability (%)': Number((simResult.original.pass_probability * 100).toFixed(1)),
          'Fail Probability (%)': Number((simResult.original.fail_probability * 100).toFixed(1)),
        },
        {
          scenario: 'Modified Scenario',
          'Pass Probability (%)': Number((simResult.modified.pass_probability * 100).toFixed(1)),
          'Fail Probability (%)': Number((simResult.modified.fail_probability * 100).toFixed(1)),
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-teal-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">What-if Scenario Simulator</h1>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Explore how the trained model responds to hypothetical changes in student characteristics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode(mode === 'early' ? 'grade_informed' : 'early')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            Mode: {mode === 'early' ? 'Early (No G1/G2)' : 'Grade-Informed (With G1/G2)'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      <AlertBanner type="warning" title="Hypothetical Simulation Disclaimer">
        These simulations illustrate model sensitivity to changed inputs. They do <strong>not</strong> establish that
        changing a single variable causes a student to pass.
      </AlertBanner>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card title="Adjust Student Characteristics" subtitle="Modify sliders & switches to test hypothetical scenarios" className="lg:col-span-5">
          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between font-medium">
                <span>Weekly Study Time (1–4)</span>
                <span className="font-mono">{mod.studytime}</span>
              </div>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={mod.studytime ?? 2}
                onChange={(e) => setMod({ ...mod, studytime: Number(e.target.value) })}
                className="mt-1 w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium">
                <span>School Absences (0–40)</span>
                <span className="font-mono">{mod.absences}</span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                step={1}
                value={mod.absences ?? 4}
                onChange={(e) => setMod({ ...mod, absences: Number(e.target.value) })}
                className="mt-1 w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium">
                <span>Past Class Failures (0–3)</span>
                <span className="font-mono">{mod.failures}</span>
              </div>
              <input
                type="range"
                min={0}
                max={3}
                step={1}
                value={mod.failures ?? 0}
                onChange={(e) => setMod({ ...mod, failures: Number(e.target.value) })}
                className="mt-1 w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium">
                <span>Going Out With Friends (1–5)</span>
                <span className="font-mono">{mod.goout}</span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={mod.goout ?? 3}
                onChange={(e) => setMod({ ...mod, goout: Number(e.target.value) })}
                className="mt-1 w-full accent-teal-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-medium mb-1">Home Internet</label>
                <select
                  value={mod.internet ?? 'yes'}
                  onChange={(e) => setMod({ ...mod, internet: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="yes">yes</option>
                  <option value="no">no</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">School Support</label>
                <select
                  value={mod.schoolsup ?? 'no'}
                  onChange={(e) => setMod({ ...mod, schoolsup: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="yes">yes</option>
                  <option value="no">no</option>
                </select>
              </div>
            </div>

            {mode === 'grade_informed' && (
              <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div>
                  <div className="flex justify-between font-medium">
                    <span>First Period Grade (G1)</span>
                    <span className="font-mono">{mod.G1}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={mod.G1 ?? 11}
                    onChange={(e) => setMod({ ...mod, G1: Number(e.target.value) })}
                    className="mt-1 w-full accent-blue-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-medium">
                    <span>Second Period Grade (G2)</span>
                    <span className="font-mono">{mod.G2}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={mod.G2 ?? 11}
                    onChange={(e) => setMod({ ...mod, G2: Number(e.target.value) })}
                    className="mt-1 w-full accent-blue-600"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveScenario}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              Save Scenario to Comparison Table
            </button>
          </div>
        </Card>

        <Card title="Original vs Modified Prediction" subtitle="Live probability shift" className="lg:col-span-7">
          {simResult && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Original Pass Prob</div>
                  <div className="mt-1 font-mono text-xl font-bold">
                    {(simResult.original.pass_probability * 100).toFixed(1)}%
                  </div>
                  <Badge variant={simResult.original.predicted_outcome === 'Pass' ? 'success' : 'danger'}>
                    {simResult.original.predicted_outcome}
                  </Badge>
                </div>

                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Modified Pass Prob</div>
                  <div className="mt-1 font-mono text-xl font-bold">
                    {(simResult.modified.pass_probability * 100).toFixed(1)}%
                  </div>
                  <Badge variant={simResult.modified.predicted_outcome === 'Pass' ? 'success' : 'danger'}>
                    {simResult.modified.predicted_outcome}
                  </Badge>
                </div>

                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">Probability Delta</div>
                  <div
                    className={`mt-1 font-mono text-xl font-bold ${
                      simResult.pass_probability_delta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {simResult.pass_probability_delta >= 0 ? '+' : ''}
                    {(simResult.pass_probability_delta * 100).toFixed(1)} pp
                  </div>
                </div>
              </div>

              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="scenario" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="Pass Probability (%)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Fail Probability (%)" fill="#e11d48" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </Card>
      </div>

      {savedScenarios.length > 0 && (
        <Card title="Saved Scenario Comparisons">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="pb-2">#</th>
                  <th className="pb-2">Study Time</th>
                  <th className="pb-2">Absences</th>
                  <th className="pb-2">Failures</th>
                  <th className="pb-2">Internet</th>
                  <th className="pb-2">Pass Prob</th>
                  <th className="pb-2">Delta</th>
                  <th className="pb-2">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {savedScenarios.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 font-mono">{s.id}</td>
                    <td className="py-2">{s.studytime}</td>
                    <td className="py-2">{s.absences}</td>
                    <td className="py-2">{s.failures}</td>
                    <td className="py-2">{s.internet}</td>
                    <td className="py-2 font-mono font-semibold">{s.passProb}%</td>
                    <td className="py-2 font-mono">{Number(s.delta) >= 0 ? `+${s.delta}` : s.delta} pp</td>
                    <td className="py-2">
                      <Badge variant={s.outcome === 'Pass' ? 'success' : 'danger'}>{s.outcome}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
