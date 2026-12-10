export interface FeatureSchemaItem {
  name: string;
  label: string;
  type: 'numeric' | 'categorical';
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  default: string | number;
  description: string;
}

export interface SchemaResponse {
  early_features: FeatureSchemaItem[];
  grade_features: FeatureSchemaItem[];
  supported_algorithms: Record<string, string>;
  pass_threshold: number;
}

export interface DatasetMeta {
  id: string;
  name: string;
  is_demo: boolean;
  source: string;
  rows: number;
  columns: number;
  g1_col: string | null;
  g2_col: string | null;
  g3_col: string | null;
  target_col: string;
  pass_threshold: number;
}

export interface DatasetListItem {
  id: string;
  name: string;
  is_demo: boolean;
  rows: number;
  columns: number;
  source: string;
  active: boolean;
}

export interface ModelMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  fail_precision: number;
  fail_recall: number;
  fail_f1: number;
  roc_auc: number | null;
  brier_score: number;
  cv_accuracy_mean: number;
  cv_accuracy_std: number;
  cv_f1_mean: number;
}

export interface ConfusionMatrixData {
  actual_fail_pred_fail: number;
  actual_fail_pred_pass: number;
  actual_pass_pred_fail: number;
  actual_pass_pred_pass: number;
  missed_failures: number;
  actual_failures: number;
  missed_failure_rate_pct: number;
}

export interface FeatureImportanceItem {
  feature: string;
  label: string;
  importance: number;
  std: number;
}

export interface PredictionFactor {
  feature: string;
  label: string;
  value: string | number;
  baseline_value: string | number;
  impact_on_pass_prob: number;
  direction: string;
  explanation: string;
}

export interface PredictionResult {
  prediction_id?: number;
  mode: 'early' | 'grade_informed';
  mode_label: string;
  algorithm: string;
  algorithm_name: string;
  dataset_name: string;
  is_demo: boolean;
  predicted_outcome: 'Pass' | 'Fail';
  pass_probability: number;
  fail_probability: number;
  risk_category: 'Low Risk' | 'Moderate Risk' | 'High Risk';
  confidence: number;
  uncertainty_warning: string | null;
  out_of_range_warnings: string[];
  top_factors: PredictionFactor[];
  used_features: Record<string, string | number>;
  disclaimer: string;
}

export interface RecentPredictionRecord {
  id: number;
  created_at: string;
  mode: string;
  algorithm: string;
  dataset_name: string;
  predicted_outcome: string;
  pass_probability: number;
  fail_probability: number;
  risk_category: string;
  confidence: number;
  is_demo: boolean;
  top_factors: PredictionFactor[];
  input_data: Record<string, string | number>;
}

export interface ModelComparisonSide {
  name: string;
  features_count: number;
  metrics: ModelMetrics;
  confusion_matrix: ConfusionMatrixData;
  roc_curve: { fpr: number; tpr: number }[];
  pr_curve: { recall: number; precision: number }[];
  top_features: FeatureImportanceItem[];
}

export interface ComparisonResponse {
  dataset_name: string;
  is_demo: boolean;
  algorithm: string;
  algorithm_name: string;
  has_grades: boolean;
  train_size: number;
  test_size: number;
  model_a: ModelComparisonSide;
  model_b: ModelComparisonSide | null;
  deltas_percentage_points: Record<string, number>;
}

export interface ExperimentRecord {
  id: number;
  created_at: string;
  name: string;
  dataset_version: string;
  dataset_rows: number;
  algorithm: string;
  include_grades: boolean;
  selected_features: string[];
  random_seed: number;
  test_size: number;
  accuracy: number;
  precision_score: number;
  recall_score: number;
  f1_score: number;
  roc_auc: number | null;
  brier_score: number | null;
  is_demo: boolean;
  notes: string;
}

export interface InterventionRecord {
  id: number;
  created_at: string;
  prediction_id: number | null;
  student_label: string;
  risk_category: string;
  actions: string[];
  completed_actions: string[];
  status: 'active' | 'completed' | 'monitoring';
  notes: string;
}
