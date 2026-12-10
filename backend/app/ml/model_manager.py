import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier

from ..config import (
    DEFAULT_RANDOM_SEED,
    DEFAULT_TEST_SIZE,
    GRADE_FEATURES,
    MODELS_DIR,
    SUPPORTED_ALGORITHMS,
    UCI_FEATURE_SCHEMA,
)
from .dataset_manager import DatasetManager


def _build_estimator(algorithm: str, seed: int = DEFAULT_RANDOM_SEED):
    if algorithm == "logistic_regression":
        return LogisticRegression(max_iter=1000, random_state=seed)
    if algorithm == "decision_tree":
        return DecisionTreeClassifier(max_depth=5, min_samples_leaf=5, random_state=seed)
    if algorithm == "random_forest":
        return RandomForestClassifier(n_estimators=150, max_depth=8, random_state=seed)
    if algorithm == "svm":
        return SVC(probability=True, kernel="rbf", C=1.0, random_state=seed)
    if algorithm == "gradient_boosting":
        return GradientBoostingClassifier(n_estimators=120, max_depth=3, learning_rate=0.08, random_state=seed)
    raise ValueError(f"Unsupported algorithm: {algorithm}")


def _human_feature_label(name: str) -> str:
    for item in UCI_FEATURE_SCHEMA + GRADE_FEATURES:
        if item["name"] == name:
            return item["label"]
    return name


class ModelManager:
    """
    Trains, evaluates, and serves Model A (Early - no G1/G2) and Model B (Grade-informed - with G1/G2)
    with strict leakage prevention and optional external .pkl/.joblib loading.
    """

    def __init__(self, dataset_manager: DatasetManager) -> None:
        self.dataset_manager = dataset_manager
        self.active_algorithm: str = "random_forest"
        self.cache: Dict[str, Any] = {}
        self.external_early_model: Optional[Any] = None
        self.external_grade_model: Optional[Any] = None
        self._check_external_models()

    def _check_external_models(self) -> None:
        for ext in [".joblib", ".pkl"]:
            early_path = MODELS_DIR / f"early_model{ext}"
            grade_path = MODELS_DIR / f"grade_model{ext}"
            if early_path.exists() and self.external_early_model is None:
                try:
                    self.external_early_model = joblib.load(early_path)
                except Exception:
                    self.external_early_model = None
            if grade_path.exists() and self.external_grade_model is None:
                try:
                    self.external_grade_model = joblib.load(grade_path)
                except Exception:
                    self.external_grade_model = None

    def invalidate_cache(self) -> None:
        self.cache.clear()

    def _get_feature_lists(self, df: pd.DataFrame, info: Dict[str, Any]) -> Tuple[List[str], List[str]]:
        excluded = {c for c in [info["g3_col"], info["target_col"]] if c}
        grade_cols = [c for c in [info["g1_col"], info["g2_col"]] if c and c in df.columns]
        early_cols = [c for c in df.columns if c not in excluded and c not in set(grade_cols)]
        grade_informed_cols = early_cols + grade_cols
        return early_cols, grade_informed_cols

    @staticmethod
    def _build_preprocessor(X: pd.DataFrame) -> ColumnTransformer:
        numeric_cols = X.select_dtypes(include=[np.number]).columns.tolist()
        categorical_cols = [c for c in X.columns if c not in numeric_cols]
        transformers = []
        if numeric_cols:
            transformers.append((
                "num",
                Pipeline([
                    ("imputer", SimpleImputer(strategy="median")),
                    ("scaler", StandardScaler()),
                ]),
                numeric_cols,
            ))
        if categorical_cols:
            transformers.append((
                "cat",
                Pipeline([
                    ("imputer", SimpleImputer(strategy="most_frequent")),
                    ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
                ]),
                categorical_cols,
            ))
        return ColumnTransformer(transformers=transformers, remainder="drop")

    def _train_and_eval_single(
        self,
        X_train: pd.DataFrame,
        X_test: pd.DataFrame,
        y_train: pd.Series,
        y_test: pd.Series,
        algorithm: str,
        seed: int = DEFAULT_RANDOM_SEED,
        compute_importance: bool = True,
    ) -> Dict[str, Any]:
        preprocessor = self._build_preprocessor(X_train)
        estimator = _build_estimator(algorithm, seed=seed)
        pipeline = Pipeline([
            ("preprocessor", preprocessor),
            ("classifier", estimator),
        ])

        # Fit ONLY on training data to prevent preprocessing leakage
        pipeline.fit(X_train, y_train)

        y_pred = pipeline.predict(X_test)
        y_prob = pipeline.predict_proba(X_test)[:, 1]  # Probability of Pass (class 1)

        acc = float(accuracy_score(y_test, y_pred))
        prec_pass = float(precision_score(y_test, y_pred, pos_label=1, zero_division=0))
        rec_pass = float(recall_score(y_test, y_pred, pos_label=1, zero_division=0))
        f1_pass = float(f1_score(y_test, y_pred, pos_label=1, zero_division=0))

        # Fail class (0) metrics - crucial for early risk intervention!
        prec_fail = float(precision_score(y_test, y_pred, pos_label=0, zero_division=0))
        rec_fail = float(recall_score(y_test, y_pred, pos_label=0, zero_division=0))
        f1_fail = float(f1_score(y_test, y_pred, pos_label=0, zero_division=0))

        roc_auc = float(roc_auc_score(y_test, y_prob)) if y_test.nunique() > 1 else None
        brier = float(brier_score_loss(y_test, y_prob))

        cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
        tn, fp, fn, tp = int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1])
        # Note: Here class 0 = Fail, class 1 = Pass.
        # A "False Negative for Risk" = student actually Failed (y_test == 0) but predicted Pass (y_pred == 1) -> fp in [0,1] matrix!
        missed_failures = fp
        actual_failures = int((y_test == 0).sum())
        missed_failure_rate = round((missed_failures / actual_failures) * 100, 2) if actual_failures > 0 else 0.0

        # ROC curve
        fpr, tpr, _ = roc_curve(y_test, y_prob)
        step_roc = max(1, len(fpr) // 30)
        roc_points = [
            {"fpr": round(float(fpr[i]), 4), "tpr": round(float(tpr[i]), 4)}
            for i in range(0, len(fpr), step_roc)
        ]
        if roc_points[-1]["fpr"] != 1.0:
            roc_points.append({"fpr": 1.0, "tpr": 1.0})

        # PR curve (for Fail class, using 1 - y_prob as risk probability and 1 - y_test as target)
        pr_prec, pr_rec, _ = precision_recall_curve(1 - y_test, 1 - y_prob)
        step_pr = max(1, len(pr_prec) // 30)
        pr_points = [
            {"recall": round(float(pr_rec[i]), 4), "precision": round(float(pr_prec[i]), 4)}
            for i in range(0, len(pr_prec), step_pr)
        ]

        # 5-fold Stratified Cross-Validation on training set (to avoid touching test set)
        cv = StratifiedKFold(n_splits=min(5, int(y_train.value_counts().min())), shuffle=True, random_state=seed)
        cv_acc = cross_val_score(pipeline, X_train, y_train, cv=cv, scoring="accuracy")
        cv_f1 = cross_val_score(pipeline, X_train, y_train, cv=cv, scoring="f1")

        # Classification report
        cls_report = classification_report(y_test, y_pred, target_names=["Fail", "Pass"], output_dict=True, zero_division=0)

        # Global feature importance via permutation importance on test set
        importances = []
        if compute_importance:
            perm = permutation_importance(pipeline, X_test, y_test, n_repeats=8, random_state=seed, scoring="f1")
            for idx, col in enumerate(X_train.columns):
                importances.append({
                    "feature": col,
                    "label": _human_feature_label(col),
                    "importance": round(float(max(0.0, perm.importances_mean[idx])), 4),
                    "std": round(float(perm.importances_std[idx]), 4),
                })
            importances.sort(key=lambda x: x["importance"], reverse=True)

        # Training baseline stats for local explanation & out-of-range detection
        baseline = {}
        numeric_ranges = {}
        for col in X_train.columns:
            if pd.api.types.is_numeric_dtype(X_train[col]):
                baseline[col] = float(X_train[col].median())
                numeric_ranges[col] = {
                    "min": float(X_train[col].min()),
                    "max": float(X_train[col].max()),
                }
            else:
                mode_val = X_train[col].mode()
                baseline[col] = str(mode_val.iloc[0]) if len(mode_val) > 0 else ""

        return {
            "pipeline": pipeline,
            "algorithm": algorithm,
            "algorithm_name": SUPPORTED_ALGORITHMS[algorithm],
            "features": list(X_train.columns),
            "train_size": int(len(X_train)),
            "test_size": int(len(X_test)),
            "y_test": y_test.to_numpy(),
            "y_prob": y_prob,
            "X_test": X_test,
            "baseline": baseline,
            "numeric_ranges": numeric_ranges,
            "metrics": {
                "accuracy": round(acc, 4),
                "precision": round(prec_pass, 4),
                "recall": round(rec_pass, 4),
                "f1_score": round(f1_pass, 4),
                "fail_precision": round(prec_fail, 4),
                "fail_recall": round(rec_fail, 4),
                "fail_f1": round(f1_fail, 4),
                "roc_auc": round(roc_auc, 4) if roc_auc is not None else None,
                "brier_score": round(brier, 4),
                "cv_accuracy_mean": round(float(cv_acc.mean()), 4),
                "cv_accuracy_std": round(float(cv_acc.std()), 4),
                "cv_f1_mean": round(float(cv_f1.mean()), 4),
            },
            "confusion_matrix": {
                "actual_fail_pred_fail": tn,
                "actual_fail_pred_pass": fp,  # Missed at-risk students!
                "actual_pass_pred_fail": fn,
                "actual_pass_pred_pass": tp,
                "missed_failures": missed_failures,
                "actual_failures": actual_failures,
                "missed_failure_rate_pct": missed_failure_rate,
            },
            "roc_curve": roc_points,
            "pr_curve": pr_points,
            "classification_report": cls_report,
            "feature_importance": importances,
        }

    def get_or_train_bundle(
        self, algorithm: Optional[str] = None, seed: int = DEFAULT_RANDOM_SEED, test_size: float = DEFAULT_TEST_SIZE
    ) -> Dict[str, Any]:
        algo = algorithm or self.active_algorithm
        if algo not in SUPPORTED_ALGORITHMS:
            raise ValueError(f"Unsupported algorithm '{algo}'. Choose from {list(SUPPORTED_ALGORITHMS.keys())}")

        ds_id = self.dataset_manager.active_dataset_id
        cache_key = f"{ds_id}:{algo}:{seed}:{test_size}"
        if cache_key in self.cache:
            return self.cache[cache_key]

        df, y, info = self.dataset_manager.get_dataframe_and_target(ds_id)
        early_cols, grade_cols = self._get_feature_lists(df, info)

        # Stratified split on indices so Model A and Model B share exact train/test rows
        indices = np.arange(len(df))
        train_idx, test_idx = train_test_split(
            indices, test_size=test_size, stratify=y, random_state=seed
        )

        y_train = y.iloc[train_idx]
        y_test = y.iloc[test_idx]

        model_a = self._train_and_eval_single(
            df[early_cols].iloc[train_idx],
            df[early_cols].iloc[test_idx],
            y_train,
            y_test,
            algorithm=algo,
            seed=seed,
        )

        has_grades = len(grade_cols) > len(early_cols)
        model_b = None
        if has_grades:
            model_b = self._train_and_eval_single(
                df[grade_cols].iloc[train_idx],
                df[grade_cols].iloc[test_idx],
                y_train,
                y_test,
                algorithm=algo,
                seed=seed,
            )

        bundle = {
            "dataset_id": ds_id,
            "dataset_name": info["name"],
            "is_demo": info["is_demo"],
            "algorithm": algo,
            "algorithm_name": SUPPORTED_ALGORITHMS[algo],
            "seed": seed,
            "test_size": test_size,
            "has_grades": has_grades,
            "model_a": model_a,
            "model_b": model_b,
            "external_models_loaded": {
                "early_model": self.external_early_model is not None,
                "grade_model": self.external_grade_model is not None,
            },
        }
        self.cache[cache_key] = bundle
        return bundle

    def get_comparison(self, algorithm: Optional[str] = None) -> Dict[str, Any]:
        bundle = self.get_or_train_bundle(algorithm)
        ma = bundle["model_a"]
        mb = bundle["model_b"]

        deltas = {}
        if mb:
            for k in ["accuracy", "precision", "recall", "f1_score", "fail_recall", "roc_auc"]:
                va = ma["metrics"].get(k)
                vb = mb["metrics"].get(k)
                if va is not None and vb is not None:
                    deltas[k] = round((vb - va) * 100, 2)  # percentage points difference

        return {
            "dataset_name": bundle["dataset_name"],
            "is_demo": bundle["is_demo"],
            "algorithm": bundle["algorithm"],
            "algorithm_name": bundle["algorithm_name"],
            "has_grades": bundle["has_grades"],
            "train_size": ma["train_size"],
            "test_size": ma["test_size"],
            "model_a": {
                "name": "Model A: Early Prediction (No G1/G2)",
                "features_count": len(ma["features"]),
                "metrics": ma["metrics"],
                "confusion_matrix": ma["confusion_matrix"],
                "roc_curve": ma["roc_curve"],
                "pr_curve": ma["pr_curve"],
                "top_features": ma["feature_importance"][:10],
            },
            "model_b": {
                "name": "Model B: Grade-Informed (With G1/G2)",
                "features_count": len(mb["features"]),
                "metrics": mb["metrics"],
                "confusion_matrix": mb["confusion_matrix"],
                "roc_curve": mb["roc_curve"],
                "pr_curve": mb["pr_curve"],
                "top_features": mb["feature_importance"][:10],
            } if mb else None,
            "deltas_percentage_points": deltas,
        }

    def get_all_algorithms_comparison(self, include_grades: bool = False) -> List[Dict[str, Any]]:
        results = []
        for algo_key, algo_label in SUPPORTED_ALGORITHMS.items():
            bundle = self.get_or_train_bundle(algo_key)
            target_model = bundle["model_b"] if (include_grades and bundle["model_b"]) else bundle["model_a"]
            results.append({
                "algorithm": algo_key,
                "algorithm_name": algo_label,
                "include_grades": include_grades and bundle["has_grades"],
                **target_model["metrics"],
                "missed_failures": target_model["confusion_matrix"]["missed_failures"],
                "actual_failures": target_model["confusion_matrix"]["actual_failures"],
            })
        return results

    def evaluate_threshold(self, threshold: float, include_grades: bool = False, algorithm: Optional[str] = None) -> Dict[str, Any]:
        bundle = self.get_or_train_bundle(algorithm)
        m = bundle["model_b"] if (include_grades and bundle["model_b"]) else bundle["model_a"]
        y_test = m["y_test"]
        y_prob = m["y_prob"]
        y_pred = (y_prob >= threshold).astype(int)

        cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
        tn, fp, fn, tp = int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1])
        actual_failures = int((y_test == 0).sum())
        return {
            "threshold": round(threshold, 2),
            "include_grades": include_grades and bundle["has_grades"],
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "precision": round(float(precision_score(y_test, y_pred, pos_label=1, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, y_pred, pos_label=1, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_test, y_pred, pos_label=1, zero_division=0)), 4),
            "fail_recall": round(float(recall_score(y_test, y_pred, pos_label=0, zero_division=0)), 4),
            "fail_precision": round(float(precision_score(y_test, y_pred, pos_label=0, zero_division=0)), 4),
            "confusion_matrix": {
                "actual_fail_pred_fail": tn,
                "actual_fail_pred_pass": fp,
                "actual_pass_pred_fail": fn,
                "actual_pass_pred_pass": tp,
                "missed_failures": fp,
                "actual_failures": actual_failures,
            },
        }

    def predict_student(
        self,
        input_data: Dict[str, Any],
        mode: str = "early",
        algorithm: Optional[str] = None,
    ) -> Dict[str, Any]:
        bundle = self.get_or_train_bundle(algorithm)
        use_grades = mode == "grade_informed" and bundle["model_b"] is not None
        model_info = bundle["model_b"] if use_grades else bundle["model_a"]

        # Strictly strip G1/G2 in early mode
        features = model_info["features"]
        row_dict: Dict[str, Any] = {}
        out_of_range_warnings: List[str] = []

        for col in features:
            val = input_data.get(col, model_info["baseline"].get(col))
            if col in model_info["numeric_ranges"]:
                try:
                    num_val = float(val)
                    r = model_info["numeric_ranges"][col]
                    if num_val < r["min"] or num_val > r["max"]:
                        out_of_range_warnings.append(
                            f"{_human_feature_label(col)} ({num_val}) is outside training range [{r['min']}, {r['max']}]."
                        )
                    row_dict[col] = num_val
                except (TypeError, ValueError):
                    row_dict[col] = model_info["baseline"][col]
            else:
                row_dict[col] = str(val) if val is not None else model_info["baseline"][col]

        X_row = pd.DataFrame([row_dict], columns=features)
        pipeline: Pipeline = model_info["pipeline"]
        pass_prob = float(pipeline.predict_proba(X_row)[0, 1])
        fail_prob = float(1.0 - pass_prob)
        outcome = "Pass" if pass_prob >= 0.5 else "Fail"

        # Confidence & uncertainty
        confidence = float(abs(pass_prob - 0.5) * 2.0)
        uncertainty_warning = None
        if 0.35 <= pass_prob <= 0.65:
            uncertainty_warning = (
                "Borderline prediction (probability near 0.50). Model confidence is low; "
                "use human academic advising rather than relying solely on this estimate."
            )

        if fail_prob >= 0.60:
            risk_category = "High Risk"
        elif fail_prob >= 0.35:
            risk_category = "Moderate Risk"
        else:
            risk_category = "Low Risk"

        # Local perturbation-based feature contributions (model-agnostic, faithful)
        contributions = []
        baseline_row = model_info["baseline"]
        for col in features:
            if row_dict[col] == baseline_row.get(col):
                continue
            perturbed = dict(row_dict)
            perturbed[col] = baseline_row.get(col)
            X_pert = pd.DataFrame([perturbed], columns=features)
            pert_pass_prob = float(pipeline.predict_proba(X_pert)[0, 1])
            delta_pass = pass_prob - pert_pass_prob
            if abs(delta_pass) >= 0.005:
                contributions.append({
                    "feature": col,
                    "label": _human_feature_label(col),
                    "value": row_dict[col],
                    "baseline_value": baseline_row.get(col),
                    "impact_on_pass_prob": round(delta_pass, 4),
                    "direction": "Positive (supports passing)" if delta_pass > 0 else "Risk factor (lowers pass prob)",
                    "explanation": (
                        f"{_human_feature_label(col)} = {row_dict[col]} shifted estimated pass probability by "
                        f"{'+' if delta_pass > 0 else ''}{round(delta_pass * 100, 1)} percentage points compared to median/typical student ({baseline_row.get(col)})."
                    ),
                })
        contributions.sort(key=lambda x: abs(x["impact_on_pass_prob"]), reverse=True)

        return {
            "mode": "grade_informed" if use_grades else "early",
            "mode_label": "Model B: Grade-Informed (With G1/G2)" if use_grades else "Model A: Early Prediction (No G1/G2)",
            "algorithm": bundle["algorithm"],
            "algorithm_name": bundle["algorithm_name"],
            "dataset_name": bundle["dataset_name"],
            "is_demo": bundle["is_demo"],
            "predicted_outcome": outcome,
            "pass_probability": round(pass_prob, 4),
            "fail_probability": round(fail_prob, 4),
            "risk_category": risk_category,
            "confidence": round(confidence, 4),
            "uncertainty_warning": uncertainty_warning,
            "out_of_range_warnings": out_of_range_warnings,
            "top_factors": contributions[:8],
            "used_features": row_dict,
            "disclaimer": (
                "This output is a statistical estimate based on historical patterns, not a guaranteed student outcome. "
                "It should inform supportive academic advising and never be used for punitive or automated high-stakes decisions."
            ),
        }

    def get_subgroup_analysis(self, algorithm: Optional[str] = None) -> List[Dict[str, Any]]:
        bundle = self.get_or_train_bundle(algorithm)
        ma = bundle["model_a"]
        mb = bundle["model_b"]
        X_test: pd.DataFrame = ma["X_test"]
        y_test = ma["y_test"]
        y_pred_a = (ma["y_prob"] >= 0.5).astype(int)
        y_pred_b = (mb["y_prob"] >= 0.5).astype(int) if mb else None

        results = []
        for col in ["sex", "school", "address", "internet"]:
            if col not in X_test.columns:
                continue
            for val in sorted(X_test[col].dropna().astype(str).unique().tolist()):
                mask = (X_test[col].astype(str) == val).to_numpy()
                n = int(mask.sum())
                if n == 0:
                    continue
                yt = y_test[mask]
                yp_a = y_pred_a[mask]
                acc_a = round(float(accuracy_score(yt, yp_a)), 4)
                fail_rec_a = round(float(recall_score(yt, yp_a, pos_label=0, zero_division=0)), 4) if (yt == 0).sum() > 0 else None
                acc_b = round(float(accuracy_score(yt, y_pred_b[mask])), 4) if y_pred_b is not None else None
                results.append({
                    "attribute": col,
                    "subgroup": str(val),
                    "sample_size": n,
                    "reliable_sample": n >= 30,
                    "model_a_accuracy": acc_a,
                    "model_a_fail_recall": fail_rec_a,
                    "model_b_accuracy": acc_b,
                    "warning": "Small sample size (n < 30); metrics may be unstable." if n < 30 else None,
                })
        return results

    def run_stress_test(self, algorithm: Optional[str] = None) -> List[Dict[str, Any]]:
        bundle = self.get_or_train_bundle(algorithm)
        ma = bundle["model_a"]
        mb = bundle["model_b"]
        X_test: pd.DataFrame = ma["X_test"]
        y_test = ma["y_test"]
        y_pred_a = (ma["y_prob"] >= 0.5).astype(int)
        y_pred_b = (mb["y_prob"] >= 0.5).astype(int) if mb else None

        scenarios = []
        checks = [
            ("High Absences (> 10)", X_test["absences"] > 10 if "absences" in X_test.columns else None),
            ("Prior Failures (>= 1)", X_test["failures"] >= 1 if "failures" in X_test.columns else None),
            ("Low Study Time (<= 1)", X_test["studytime"] <= 1 if "studytime" in X_test.columns else None),
            ("No Home Internet", X_test["internet"].astype(str) == "no" if "internet" in X_test.columns else None),
            ("Zero Prior Failures", X_test["failures"] == 0 if "failures" in X_test.columns else None),
        ]
        for label, mask_series in checks:
            if mask_series is None:
                continue
            mask = mask_series.to_numpy()
            n = int(mask.sum())
            if n < 3:
                continue
            yt = y_test[mask]
            yp_a = y_pred_a[mask]
            acc_a = round(float(accuracy_score(yt, yp_a)), 4)
            fail_rec_a = round(float(recall_score(yt, yp_a, pos_label=0, zero_division=0)), 4) if (yt == 0).sum() > 0 else None
            acc_b = round(float(accuracy_score(yt, y_pred_b[mask])), 4) if y_pred_b is not None else None
            scenarios.append({
                "scenario": label,
                "sample_size": n,
                "actual_fail_count": int((yt == 0).sum()),
                "model_a_accuracy": acc_a,
                "model_a_fail_recall": fail_rec_a,
                "model_b_accuracy": acc_b,
            })
        return scenarios
