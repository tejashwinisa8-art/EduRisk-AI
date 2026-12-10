import React, { useEffect, useState } from 'react';
import { CheckSquare, HeartHandshake, Plus, Square } from 'lucide-react';
import { api } from '../services/api';
import { AlertBanner, Badge, Card, ErrorState, LoadingState } from '../components/ui/Card';
import { InterventionRecord } from '../types';

export const InterventionIntelligence: React.FC = () => {
  const [items, setItems] = useState<InterventionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newRisk, setNewRisk] = useState('Moderate Risk');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listInterventions();
      setItems(res.interventions || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load interventions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    await api.createIntervention({
      student_label: newLabel.trim(),
      risk_category: newRisk,
      actions: [
        'Schedule supportive academic advising check-in',
        'Review attendance and weekly study schedule',
        'Connect with peer tutoring or study group',
        'Monitor mid-term progress after 3 weeks',
      ],
      notes: 'Created in Intervention Intelligence',
    });
    setNewLabel('');
    await load();
  };

  const toggleAction = async (item: InterventionRecord, action: string) => {
    const exists = item.completed_actions.includes(action);
    const updated = exists
      ? item.completed_actions.filter((a) => a !== action)
      : [...item.completed_actions, action];
    const nextStatus = updated.length === item.actions.length ? 'completed' : 'active';
    await api.updateIntervention(item.id, {
      completed_actions: updated,
      status: nextStatus,
      notes: item.notes,
    });
    await load();
  };

  if (loading) return <LoadingState message="Loading intervention plans..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <HeartHandshake className="h-5 w-5 text-teal-600" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Intervention Intelligence</h1>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Supportive academic guidance, follow-up checklists, and progress tracking.
        </p>
      </div>

      <AlertBanner type="info" title="Ethical & Supportive Use Policy">
        Risk predictions must <strong>never</strong> be used to punish students, restrict opportunities, or make automated
        high-stakes decisions. All interventions are advisory and supportive.
      </AlertBanner>

      {/* Recommended Support Playbook */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card title="High Risk Support Playbook" subtitle="Estimated Fail Prob >= 60%">
          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <li>• One-on-one academic advisor meeting within 1 week</li>
            <li>• Structured attendance recovery & barrier check</li>
            <li>• Weekly peer tutoring & guided study plan</li>
          </ul>
        </Card>
        <Card title="Moderate Risk Support Playbook" subtitle="Estimated Fail Prob 35%–60%">
          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <li>• Study schedule optimization (target +2 hrs/week)</li>
            <li>• Early formative quiz check-in</li>
            <li>• Optional study group / office hours referral</li>
          </ul>
        </Card>
        <Card title="Low Risk Maintenance" subtitle="Estimated Fail Prob < 35%">
          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <li>• Standard periodic academic progress monitoring</li>
            <li>• Encourage continued study habits & attendance</li>
            <li>• Re-evaluate if mid-term G1 drops unexpectedly</li>
          </ul>
        </Card>
      </div>

      {/* Create New Plan */}
      <Card title="Create Supportive Follow-up Plan">
        <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium mb-1">Anonymized Student Identifier</label>
            <input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g., Cohort-A Student #104"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Risk Category</label>
            <select
              value={newRisk}
              onChange={(e) => setNewRisk(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option>High Risk</option>
              <option>Moderate Risk</option>
              <option>Low Risk</option>
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Support Plan
          </button>
        </form>
      </Card>

      {/* Active Plans */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {items.length === 0 ? (
          <Card className="lg:col-span-2">
            <p className="py-6 text-center text-xs text-slate-500">
              No active intervention plans yet. Create one above or send a prediction from Early Risk Prediction.
            </p>
          </Card>
        ) : (
          items.map((item) => {
            const pct = item.actions.length
              ? Math.round((item.completed_actions.length / item.actions.length) * 100)
              : 0;
            return (
              <Card
                key={item.id}
                title={item.student_label}
                subtitle={item.notes || 'Supportive follow-up checklist'}
                action={
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        item.risk_category === 'High Risk'
                          ? 'danger'
                          : item.risk_category === 'Moderate Risk'
                          ? 'warning'
                          : 'success'
                      }
                    >
                      {item.risk_category}
                    </Badge>
                    <Badge variant={item.status === 'completed' ? 'success' : 'info'}>{pct}%</Badge>
                  </div>
                }
              >
                <div className="space-y-2">
                  {item.actions.map((act) => {
                    const done = item.completed_actions.includes(act);
                    return (
                      <button
                        key={act}
                        type="button"
                        onClick={() => toggleAction(item, act)}
                        className="flex w-full items-center gap-2.5 rounded-lg border border-slate-100 p-2 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                      >
                        {done ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-teal-600" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        <span className={done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                          {act}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};
