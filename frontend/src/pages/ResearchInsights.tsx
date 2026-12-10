import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, FlaskConical, HelpCircle } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { AlertBanner, Badge, Card, ErrorState, LoadingState } from '../components/ui/Card';

export const ResearchInsights: React.FC = () => {
  const { algorithm, dataVersion } = useApp();
  const [insights, setInsights] = useState<any>(null);
  const [comp, setComp] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ins, cmp] = await Promise.all([api.researchInsights(algorithm), api.comparison(algorithm)]);
      setInsights(ins);
      setComp(cmp);
    } catch (e: any) {
      setError(e.message || 'Failed to load research insights');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [algorithm, dataVersion]);

  if (loading) return <LoadingState message="Synthesizing research findings from evaluation results..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!insights || !comp) return null;

  const ma = comp.model_a;
  const mb = comp.model_b;

  const findingsChart = [
    {
      metric: 'Accuracy',
      'Model A (Early)': Number((ma.metrics.accuracy * 100).toFixed(1)),
      'Model B (With G1/G2)': mb ? Number((mb.metrics.accuracy * 100).toFixed(1)) : 0,
    },
    {
      metric: 'F1-Score',
      'Model A (Early)': Number((ma.metrics.f1_score * 100).toFixed(1)),
      'Model B (With G1/G2)': mb ? Number((mb.metrics.f1_score * 100).toFixed(1)) : 0,
    },
    {
      metric: 'Fail Recall',
      'Model A (Early)': Number((ma.metrics.fail_recall * 100).toFixed(1)),
      'Model B (With G1/G2)': mb ? Number((mb.metrics.fail_recall * 100).toFixed(1)) : 0,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-teal-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Research Insights & Findings</h1>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Generated dynamically from <strong>{insights.dataset_name}</strong> ({insights.algorithm_name}).
          </p>
        </div>

        <a
          href={`/api/reports?report_type=comparison&fmt=pdf&algorithm=${algorithm}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
        >
          <Download className="h-3.5 w-3.5" />
          Download Research Report (PDF)
        </a>
      </div>

      {insights.is_demo && (
        <AlertBanner type="warning" title="Demo Dataset Notice">
          These findings reflect the synthetic UCI-schema demonstration dataset. Upload real UCI data in Dataset Explorer
          to generate publishable experimental results.
        </AlertBanner>
      )}

      {/* Research Question Tracker */}
      <Card title="Research Question Tracker" subtitle="Central questions, empirical answers, and verification status">
        <div className="space-y-4">
          {insights.research_questions.map((rq: any) => (
            <div
              key={rq.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/30"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="info">{rq.id}</Badge>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{rq.question}</h3>
                </div>
                <Badge variant="success">
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                  {rq.status}
                </Badge>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{rq.answer}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Research Findings Visualization + Open Questions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Research Findings: Early vs Grade-Informed (%)" subtitle="Empirical performance gap">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={findingsChart}>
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

        <Card title="Open & Unanswered Research Questions" subtitle="Scope boundaries & future work">
          <ul className="space-y-3">
            {insights.unanswered_questions.map((q: string, i: number) => (
              <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <HelpCircle className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                <span>{q}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
};
