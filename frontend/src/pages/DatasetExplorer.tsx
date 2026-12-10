import React, { useEffect, useState } from 'react';
import { Database, Download, Search, Upload } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { AlertBanner, Badge, Card, ErrorState, LoadingState, MetricCard } from '../components/ui/Card';

export const DatasetExplorer: React.FC = () => {
  const { refreshDatasets, bumpDataVersion, dataVersion } = useApp();
  const [summary, setSummary] = useState<any>(null);
  const [preview, setPreview] = useState<any>(null);
  const [drift, setDrift] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('all');
  const [selectedCols, setSelectedCols] = useState<string[]>([]);

  // Upload state
  const [file, setFile] = useState<File | null>(null);
  const [g1Col, setG1Col] = useState('G1');
  const [g2Col, setG2Col] = useState('G2');
  const [g3Col, setG3Col] = useState('G3');
  const [targetCol, setTargetCol] = useState('G3');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sum, prev, dr] = await Promise.all([
        api.datasetSummary(),
        api.datasetPreview({ search, outcome: outcomeFilter, limit: 25 }),
        api.datasetDrift(),
      ]);
      setSummary(sum);
      setPreview(prev);
      setDrift(dr);
      if (selectedCols.length === 0 && sum.all_columns) {
        setSelectedCols(sum.all_columns.slice(0, 10));
      }
    } catch (e: any) {
      setError(e.message || 'Failed to load dataset');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [dataVersion]);

  const handleFilter = async () => {
    const prev = await api.datasetPreview({
      search,
      outcome: outcomeFilter,
      columns: selectedCols.join(','),
      limit: 30,
    });
    setPreview(prev);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setUploadMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('g1_col', g1Col);
      fd.append('g2_col', g2Col);
      fd.append('g3_col', g3Col);
      fd.append('target_col', targetCol);
      const res = await api.uploadDataset(fd);
      setUploadMsg({ type: 'success', text: `Loaded "${res.meta.name}" (${res.meta.rows} rows).` });
      await refreshDatasets();
      bumpDataVersion();
    } catch (err: any) {
      setUploadMsg({ type: 'error', text: err.message || 'Upload failed' });
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <LoadingState message="Analyzing dataset quality, correlations, and distributions..." />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;
  if (!summary) return null;

  const dq = summary.data_quality;
  const corr = summary.correlation;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Dataset Explorer & Quality Lab</h1>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Active: <strong>{summary.meta.name}</strong> ({summary.meta.source})
          </p>
        </div>

        <div className="flex gap-2">
          <a
            href={`/api/dataset/export?search=${encodeURIComponent(search)}&outcome=${outcomeFilter}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            Export Filtered CSV
          </a>
          <a
            href="/api/reports?report_type=dataset&fmt=pdf"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            Dataset PDF Report
          </a>
        </div>
      </div>

      {/* Upload & Column Mapping */}
      <Card
        title="Upload UCI Dataset (CSV or Excel)"
        subtitle="Original dataset values are preserved; map G1, G2, G3 & target columns if names differ"
      >
        <form onSubmit={handleUpload} className="grid grid-cols-1 gap-3 sm:grid-cols-6 sm:items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Select .csv / .xlsx file</label>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Target Col</label>
            <input
              value={targetCol}
              onChange={(e) => setTargetCol(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">G1 Col</label>
            <input
              value={g1Col}
              onChange={(e) => setG1Col(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">G2 Col</label>
            <input
              value={g2Col}
              onChange={(e) => setG2Col(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <button
            type="submit"
            disabled={!file || uploading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Uploading...' : 'Upload & Analyze'}
          </button>
        </form>
        {uploadMsg && (
          <div className="mt-3">
            <AlertBanner type={uploadMsg.type}>{uploadMsg.text}</AlertBanner>
          </div>
        )}
      </Card>

      {/* Data Quality Report */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Rows × Columns" value={`${summary.total_records} × ${summary.total_columns}`} accent="navy" />
        <MetricCard label="Completeness" value={`${dq.completeness_pct}%`} subtext={`${dq.total_missing_cells} missing cells`} accent="teal" />
        <MetricCard label="Duplicate Rows" value={dq.duplicate_rows} subtext="Exact row duplicates" accent="amber" />
        <MetricCard
          label="Pass / Fail Rate"
          value={`${summary.pass_percentage}% / ${summary.fail_percentage}%`}
          subtext={`${summary.pass_count} Pass • ${summary.fail_count} Fail`}
          accent="emerald"
        />
      </div>

      {/* Grade Distributions */}
      {summary.grade_distributions?.G3 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card title="Final Grade (G3) Distribution" subtitle="Pass threshold = 10">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.grade_distributions.G3}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="grade" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="Weekly Study Time Distribution" subtitle="1: <2h, 2: 2-5h, 3: 5-10h, 4: >10h">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.feature_histograms?.studytime || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Correlation Heatmap */}
      {corr && corr.columns.length > 0 && (
        <Card title="Feature Correlation Heatmap" subtitle="Top numeric features correlated with Pass outcome (Pearson r)">
          <div className="overflow-x-auto">
            <table className="text-[11px]">
              <thead>
                <tr>
                  <th className="p-1.5 text-left">Feature</th>
                  {corr.columns.map((c: string) => (
                    <th key={c} className="p-1.5 font-mono text-center">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {corr.columns.map((rowCol: string, i: number) => (
                  <tr key={rowCol}>
                    <td className="p-1.5 font-mono font-semibold">{rowCol}</td>
                    {corr.matrix[i].map((val: number, j: number) => {
                      const intensity = Math.min(0.85, Math.abs(val));
                      const bg =
                        val >= 0
                          ? `rgba(13, 148, 136, ${intensity})`
                          : `rgba(225, 29, 72, ${intensity})`;
                      return (
                        <td
                          key={j}
                          style={{ backgroundColor: bg, color: intensity > 0.45 ? '#fff' : undefined }}
                          className="p-1.5 text-center font-mono"
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Dataset Preview */}
      <Card
        title="Interactive Dataset Preview"
        subtitle={`Showing ${preview?.records?.length || 0} of ${preview?.total_filtered || 0} matching records`}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search records..."
              className="w-full rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <select
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All Outcomes</option>
            <option value="pass">Pass Only</option>
            <option value="fail">Fail Only</option>
          </select>
          <button
            type="button"
            onClick={handleFilter}
            className="rounded-lg bg-blue-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Apply Filter
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                {(preview?.columns || []).slice(0, 10).map((col: string) => (
                  <th key={col} className="pb-2 pr-3 font-mono font-medium">
                    {col}
                  </th>
                ))}
                <th className="pb-2 font-medium">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(preview?.records || []).map((row: any, idx: number) => (
                <tr key={idx}>
                  {(preview?.columns || []).slice(0, 10).map((col: string) => (
                    <td key={col} className="py-1.5 pr-3 font-mono">
                      {String(row[col] ?? '')}
                    </td>
                  ))}
                  <td className="py-1.5">
                    <Badge variant={row._outcome === 'Pass' ? 'success' : 'danger'}>{row._outcome}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Model Drift Monitor */}
      {drift && (
        <Card title="Model Drift Monitor (Covariate Distribution Check)" subtitle={`${drift.baseline_name} vs ${drift.incoming_name}`}>
          <AlertBanner type="info">{drift.methodology_note}</AlertBanner>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="pb-2">Feature</th>
                  <th className="pb-2">Baseline Mean</th>
                  <th className="pb-2">Incoming Mean</th>
                  <th className="pb-2">Std Diff</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {drift.feature_shifts.map((s: any) => (
                  <tr key={s.feature}>
                    <td className="py-1.5 font-mono font-medium">{s.feature}</td>
                    <td className="py-1.5 font-mono">{s.baseline_mean}</td>
                    <td className="py-1.5 font-mono">{s.incoming_mean}</td>
                    <td className="py-1.5 font-mono">{s.standardized_diff}</td>
                    <td className="py-1.5">
                      <Badge variant={s.status === 'Stable' ? 'success' : 'warning'}>{s.status}</Badge>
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
