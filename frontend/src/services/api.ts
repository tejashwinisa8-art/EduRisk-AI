const API_BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options?.headers,
    },
    ...options,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      detail = err.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  health: () => request<any>('/health'),
  schema: () => request<any>('/schema'),
  dashboard: (algorithm?: string) =>
    request<any>(`/dashboard${algorithm ? `?algorithm=${encodeURIComponent(algorithm)}` : ''}`),
  listDatasets: () => request<{ datasets: any[] }>('/datasets'),
  selectDataset: (dataset_id: string) =>
    request<{ meta: any }>('/datasets/select', {
      method: 'POST',
      body: JSON.stringify({ dataset_id }),
    }),
  uploadDataset: (formData: FormData) =>
    request<{ status: string; meta: any }>('/dataset/upload', {
      method: 'POST',
      body: formData,
    }),
  datasetSummary: () => request<any>('/dataset/summary'),
  datasetPreview: (params: { search?: string; outcome?: string; columns?: string; limit?: number; offset?: number }) => {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.outcome) q.set('outcome', params.outcome);
    if (params.columns) q.set('columns', params.columns);
    if (params.limit) q.set('limit', String(params.limit));
    if (params.offset !== undefined) q.set('offset', String(params.offset));
    return request<any>(`/dataset/preview?${q.toString()}`);
  },
  datasetDrift: (compareId?: string) =>
    request<any>(`/dataset/drift${compareId ? `?compare_dataset_id=${encodeURIComponent(compareId)}` : ''}`),
  predict: (payload: { mode: 'early' | 'grade_informed'; algorithm?: string; features: Record<string, any> }) =>
    request<any>('/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  recentPredictions: (limit = 15) => request<{ predictions: any[] }>(`/predictions/recent?limit=${limit}`),
  comparison: (algorithm?: string) =>
    request<any>(`/models/comparison${algorithm ? `?algorithm=${encodeURIComponent(algorithm)}` : ''}`),
  evaluation: (algorithm?: string, includeGrades = false) =>
    request<any>(`/models/evaluation?include_grades=${includeGrades}${algorithm ? `&algorithm=${encodeURIComponent(algorithm)}` : ''}`),
  thresholdEval: (threshold: number, includeGrades = false, algorithm?: string) =>
    request<any>(
      `/models/threshold?threshold=${threshold}&include_grades=${includeGrades}${algorithm ? `&algorithm=${encodeURIComponent(algorithm)}` : ''}`
    ),
  featureImportance: (algorithm?: string) =>
    request<any>(`/models/feature-importance${algorithm ? `?algorithm=${encodeURIComponent(algorithm)}` : ''}`),
  subgroups: (algorithm?: string) =>
    request<{ subgroups: any[] }>(`/models/subgroups${algorithm ? `?algorithm=${encodeURIComponent(algorithm)}` : ''}`),
  stressTest: (algorithm?: string) =>
    request<{ scenarios: any[] }>(`/models/stress-test${algorithm ? `?algorithm=${encodeURIComponent(algorithm)}` : ''}`),
  simulate: (payload: {
    mode: 'early' | 'grade_informed';
    algorithm?: string;
    original_features: Record<string, any>;
    modified_features: Record<string, any>;
  }) =>
    request<any>('/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listExperiments: () => request<{ experiments: any[] }>('/experiments'),
  createExperiment: (payload: {
    name: string;
    algorithm: string;
    include_grades: boolean;
    random_seed: number;
    test_size: number;
    notes: string;
  }) =>
    request<{ id: number; status: string }>('/experiments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listInterventions: () => request<{ interventions: any[] }>('/interventions'),
  createIntervention: (payload: {
    student_label: string;
    risk_category: string;
    actions: string[];
    prediction_id?: number | null;
    notes?: string;
  }) =>
    request<{ id: number; status: string }>('/interventions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateIntervention: (id: number, payload: { completed_actions: string[]; status: string; notes: string }) =>
    request<{ status: string }>(`/interventions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  researchInsights: (algorithm?: string) =>
    request<any>(`/research/insights${algorithm ? `?algorithm=${encodeURIComponent(algorithm)}` : ''}`),
};
