import io
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from ..config import DATA_DIR, GRADE_FEATURES, PASS_THRESHOLD, UCI_FEATURE_SCHEMA


def _generate_demo_uci_dataframe(n_samples: int = 395, seed: int = 42) -> pd.DataFrame:
    """
    Generates a clearly labelled synthetic demonstration dataset matching the UCI
    Student Performance schema so the platform can be demonstrated before a real
    UCI CSV (student-mat.csv / student-por.csv) is uploaded.
    """
    rng = np.random.default_rng(seed)

    school = rng.choice(["GP", "MS"], size=n_samples, p=[0.88, 0.12])
    sex = rng.choice(["F", "M"], size=n_samples, p=[0.53, 0.47])
    age = rng.choice([15, 16, 17, 18, 19, 20, 21, 22], size=n_samples, p=[0.20, 0.26, 0.25, 0.20, 0.06, 0.015, 0.01, 0.005])
    address = rng.choice(["U", "R"], size=n_samples, p=[0.78, 0.22])
    famsize = rng.choice(["GT3", "LE3"], size=n_samples, p=[0.71, 0.29])
    pstatus = rng.choice(["T", "A"], size=n_samples, p=[0.90, 0.10])
    medu = rng.choice([0, 1, 2, 3, 4], size=n_samples, p=[0.01, 0.15, 0.26, 0.25, 0.33])
    fedu = rng.choice([0, 1, 2, 3, 4], size=n_samples, p=[0.01, 0.20, 0.29, 0.26, 0.24])
    mjob = rng.choice(["at_home", "health", "other", "services", "teacher"], size=n_samples, p=[0.15, 0.09, 0.36, 0.26, 0.14])
    fjob = rng.choice(["at_home", "health", "other", "services", "teacher"], size=n_samples, p=[0.05, 0.05, 0.55, 0.28, 0.07])
    reason = rng.choice(["course", "home", "reputation", "other"], size=n_samples, p=[0.37, 0.28, 0.26, 0.09])
    guardian = rng.choice(["mother", "father", "other"], size=n_samples, p=[0.69, 0.23, 0.08])
    traveltime = rng.choice([1, 2, 3, 4], size=n_samples, p=[0.65, 0.27, 0.06, 0.02])
    studytime = rng.choice([1, 2, 3, 4], size=n_samples, p=[0.26, 0.50, 0.17, 0.07])
    failures = rng.choice([0, 1, 2, 3], size=n_samples, p=[0.79, 0.13, 0.04, 0.04])
    schoolsup = rng.choice(["yes", "no"], size=n_samples, p=[0.13, 0.87])
    famsup = rng.choice(["yes", "no"], size=n_samples, p=[0.61, 0.39])
    paid = rng.choice(["yes", "no"], size=n_samples, p=[0.46, 0.54])
    activities = rng.choice(["yes", "no"], size=n_samples, p=[0.51, 0.49])
    nursery = rng.choice(["yes", "no"], size=n_samples, p=[0.79, 0.21])
    higher = rng.choice(["yes", "no"], size=n_samples, p=[0.95, 0.05])
    internet = rng.choice(["yes", "no"], size=n_samples, p=[0.83, 0.17])
    romantic = rng.choice(["yes", "no"], size=n_samples, p=[0.33, 0.67])
    famrel = rng.choice([1, 2, 3, 4, 5], size=n_samples, p=[0.02, 0.05, 0.17, 0.49, 0.27])
    freetime = rng.choice([1, 2, 3, 4, 5], size=n_samples, p=[0.05, 0.16, 0.40, 0.29, 0.10])
    goout = rng.choice([1, 2, 3, 4, 5], size=n_samples, p=[0.06, 0.26, 0.33, 0.22, 0.13])
    dalc = rng.choice([1, 2, 3, 4, 5], size=n_samples, p=[0.70, 0.19, 0.07, 0.02, 0.02])
    walc = rng.choice([1, 2, 3, 4, 5], size=n_samples, p=[0.38, 0.22, 0.20, 0.13, 0.07])
    health = rng.choice([1, 2, 3, 4, 5], size=n_samples, p=[0.12, 0.11, 0.23, 0.17, 0.37])
    absences = np.clip(rng.negative_binomial(n=2, p=0.28, size=n_samples), 0, 75)

    # Latent academic readiness from early features (with realistic noise)
    higher_num = (higher == "yes").astype(float)
    internet_num = (internet == "yes").astype(float)
    schoolsup_num = (schoolsup == "yes").astype(float)
    famsup_num = (famsup == "yes").astype(float)
    latent = (
        11.2
        + 0.75 * (studytime - 2.0)
        - 2.15 * failures
        - 0.06 * np.minimum(absences, 30)
        + 0.35 * (medu - 2.0)
        + 1.3 * (higher_num - 0.9)
        + 0.45 * (internet_num - 0.8)
        - 0.30 * (goout - 3.0)
        - 0.25 * (dalc - 1.5)
        + 0.25 * (famsup_num - 0.5)
        - 0.35 * schoolsup_num
        + rng.normal(0, 2.35, size=n_samples)
    )

    g1 = np.clip(np.round(latent + rng.normal(0, 1.3, size=n_samples)), 0, 20).astype(int)
    g2 = np.clip(np.round(0.82 * g1 + 0.18 * latent + rng.normal(0, 1.15, size=n_samples)), 0, 20).astype(int)
    g3 = np.clip(np.round(0.75 * g2 + 0.20 * g1 + 0.05 * latent + rng.normal(0, 1.25, size=n_samples)), 0, 20).astype(int)

    df = pd.DataFrame({
        "school": school,
        "sex": sex,
        "age": age,
        "address": address,
        "famsize": famsize,
        "Pstatus": pstatus,
        "Medu": medu,
        "Fedu": fedu,
        "Mjob": mjob,
        "Fjob": fjob,
        "reason": reason,
        "guardian": guardian,
        "traveltime": traveltime,
        "studytime": studytime,
        "failures": failures,
        "schoolsup": schoolsup,
        "famsup": famsup,
        "paid": paid,
        "activities": activities,
        "nursery": nursery,
        "higher": higher,
        "internet": internet,
        "romantic": romantic,
        "famrel": famrel,
        "freetime": freetime,
        "goout": goout,
        "Dalc": dalc,
        "Walc": walc,
        "health": health,
        "absences": absences,
        "G1": g1,
        "G2": g2,
        "G3": g3,
    })
    return df


class DatasetManager:
    """Manages active datasets, validation, column mapping, EDA, quality & drift."""

    def __init__(self) -> None:
        self.datasets: Dict[str, Dict[str, Any]] = {}
        self.active_dataset_id: str = ""
        self._load_initial_datasets()

    def _load_initial_datasets(self) -> None:
        # Check for real UCI files in DATA_DIR
        found_real = False
        for fname in ["student-mat.csv", "student-por.csv"]:
            fpath = DATA_DIR / fname
            if fpath.exists():
                try:
                    df = self._read_csv_auto(fpath)
                    ds_id = fname.replace(".csv", "")
                    self.datasets[ds_id] = {
                        "id": ds_id,
                        "name": f"UCI {fname}",
                        "df": df,
                        "is_demo": False,
                        "g1_col": "G1" if "G1" in df.columns else None,
                        "g2_col": "G2" if "G2" in df.columns else None,
                        "g3_col": "G3" if "G3" in df.columns else None,
                        "target_col": "G3" if "G3" in df.columns else df.columns[-1],
                        "pass_threshold": PASS_THRESHOLD,
                        "source": f"Local file: {fname}",
                    }
                    if not found_real:
                        self.active_dataset_id = ds_id
                        found_real = True
                except Exception:
                    pass

        # Always register the demo dataset as a fallback / demonstration option
        demo_df = _generate_demo_uci_dataframe()
        self.datasets["demo_uci"] = {
            "id": "demo_uci",
            "name": "Synthetic Demo Dataset (UCI Schema)",
            "df": demo_df,
            "is_demo": True,
            "g1_col": "G1",
            "g2_col": "G2",
            "g3_col": "G3",
            "target_col": "G3",
            "pass_threshold": PASS_THRESHOLD,
            "source": "Generated synthetic sample matching UCI Student Performance schema (Demo Mode)",
        }
        if not found_real:
            self.active_dataset_id = "demo_uci"

    @staticmethod
    def _read_csv_auto(path_or_bytes: Any) -> pd.DataFrame:
        if isinstance(path_or_bytes, (str, Path)):
            with open(path_or_bytes, "r", encoding="utf-8-sig", errors="replace") as f:
                sample = f.read(4096)
            sep = ";" if sample.count(";") > sample.count(",") else ","
            return pd.read_csv(path_or_bytes, sep=sep)
        else:
            raw = path_or_bytes.decode("utf-8-sig", errors="replace")
            sep = ";" if raw[:4096].count(";") > raw[:4096].count(",") else ","
            return pd.read_csv(io.StringIO(raw), sep=sep)

    def list_datasets(self) -> List[Dict[str, Any]]:
        result = []
        for ds_id, info in self.datasets.items():
            df = info["df"]
            result.append({
                "id": ds_id,
                "name": info["name"],
                "is_demo": info["is_demo"],
                "rows": int(len(df)),
                "columns": int(len(df.columns)),
                "source": info["source"],
                "active": ds_id == self.active_dataset_id,
            })
        return result

    def select_dataset(self, dataset_id: str) -> Dict[str, Any]:
        if dataset_id not in self.datasets:
            raise ValueError(f"Dataset '{dataset_id}' not found.")
        self.active_dataset_id = dataset_id
        return self.get_active_meta()

    def get_active(self) -> Dict[str, Any]:
        return self.datasets[self.active_dataset_id]

    def get_active_meta(self) -> Dict[str, Any]:
        info = self.get_active()
        df = info["df"]
        return {
            "id": info["id"],
            "name": info["name"],
            "is_demo": info["is_demo"],
            "source": info["source"],
            "rows": int(len(df)),
            "columns": int(len(df.columns)),
            "g1_col": info["g1_col"],
            "g2_col": info["g2_col"],
            "g3_col": info["g3_col"],
            "target_col": info["target_col"],
            "pass_threshold": info["pass_threshold"],
        }

    def get_dataframe_and_target(self, dataset_id: Optional[str] = None) -> Tuple[pd.DataFrame, pd.Series, Dict[str, Any]]:
        info = self.datasets[dataset_id or self.active_dataset_id]
        df = info["df"].copy()
        target_col = info["target_col"]
        threshold = info["pass_threshold"]

        if target_col not in df.columns:
            raise ValueError(f"Target column '{target_col}' not found in dataset.")

        target_series = df[target_col]
        if pd.api.types.is_numeric_dtype(target_series):
            unique_vals = set(target_series.dropna().unique().tolist())
            if unique_vals.issubset({0, 1}):
                y = target_series.astype(int)
            else:
                y = (target_series >= threshold).astype(int)
        else:
            lowered = target_series.astype(str).str.strip().str.lower()
            y = lowered.isin(["pass", "passed", "1", "true", "yes"]).astype(int)

        return df, y, info

    def upload_dataset(
        self,
        filename: str,
        content: bytes,
        g1_col: Optional[str] = "G1",
        g2_col: Optional[str] = "G2",
        g3_col: Optional[str] = "G3",
        target_col: Optional[str] = "G3",
        pass_threshold: int = PASS_THRESHOLD,
    ) -> Dict[str, Any]:
        ext = Path(filename).suffix.lower()
        if ext == ".csv":
            df = self._read_csv_auto(content)
        elif ext in [".xlsx", ".xls"]:
            df = pd.read_excel(io.BytesIO(content))
        else:
            raise ValueError("Unsupported file format. Please upload a .csv, .xlsx, or .xls file.")

        if df.empty or len(df) < 20:
            raise ValueError("Uploaded dataset must contain at least 20 rows for stratified evaluation.")
        if len(df.columns) < 3:
            raise ValueError("Uploaded dataset must contain at least 3 columns.")

        # Resolve column mappings safely
        cols = list(df.columns)
        resolved_target = target_col if target_col in cols else ("G3" if "G3" in cols else cols[-1])
        resolved_g1 = g1_col if g1_col in cols else ("G1" if "G1" in cols else None)
        resolved_g2 = g2_col if g2_col in cols else ("G2" if "G2" in cols else None)
        resolved_g3 = g3_col if g3_col in cols else ("G3" if "G3" in cols else resolved_target)

        # Validate binary target has both classes
        temp_ds_id = f"uploaded_{Path(filename).stem.lower().replace(' ', '_')}"
        self.datasets[temp_ds_id] = {
            "id": temp_ds_id,
            "name": filename,
            "df": df,
            "is_demo": False,
            "g1_col": resolved_g1,
            "g2_col": resolved_g2,
            "g3_col": resolved_g3,
            "target_col": resolved_target,
            "pass_threshold": pass_threshold,
            "source": f"Uploaded file: {filename}",
        }
        try:
            _, y, _ = self.get_dataframe_and_target(temp_ds_id)
            if y.nunique() < 2:
                del self.datasets[temp_ds_id]
                raise ValueError(
                    f"Target column '{resolved_target}' with threshold {pass_threshold} produced only one class. "
                    "Please check your target column or pass threshold."
                )
        except Exception:
            if temp_ds_id in self.datasets:
                del self.datasets[temp_ds_id]
            raise

        self.active_dataset_id = temp_ds_id
        return self.get_active_meta()

    def get_summary(self) -> Dict[str, Any]:
        df, y, info = self.get_dataframe_and_target()
        total = int(len(df))
        pass_count = int((y == 1).sum())
        fail_count = int((y == 0).sum())
        pass_pct = round((pass_count / total) * 100, 2) if total else 0.0
        fail_pct = round((fail_count / total) * 100, 2) if total else 0.0

        excluded = {c for c in [info["g3_col"], info["target_col"]] if c}
        early_features = [c for c in df.columns if c not in excluded and c not in {info["g1_col"], info["g2_col"]}]
        grade_features = [c for c in [info["g1_col"], info["g2_col"]] if c and c in df.columns]

        dtypes = {col: str(df[col].dtype) for col in df.columns}
        missing_by_col = {col: int(df[col].isna().sum()) for col in df.columns if df[col].isna().sum() > 0}
        total_missing = int(df.isna().sum().sum())
        duplicate_rows = int(df.duplicated().sum())

        # Out-of-range checks for known UCI columns
        invalid_checks = []
        for schema_item in UCI_FEATURE_SCHEMA + GRADE_FEATURES:
            col = schema_item["name"]
            if col in df.columns and schema_item["type"] == "numeric":
                series = pd.to_numeric(df[col], errors="coerce")
                non_numeric = int(series.isna().sum() - df[col].isna().sum())
                out_of_range = int(((series < schema_item["min"]) | (series > schema_item["max"])).sum())
                if non_numeric > 0 or out_of_range > 0:
                    invalid_checks.append({
                        "column": col,
                        "non_numeric_count": non_numeric,
                        "out_of_range_count": out_of_range,
                        "expected_range": f"{schema_item['min']}–{schema_item['max']}",
                    })

        # Descriptive stats
        numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
        descriptive_stats = []
        for col in numeric_cols:
            s = df[col].dropna()
            if len(s) == 0:
                continue
            descriptive_stats.append({
                "column": col,
                "count": int(len(s)),
                "mean": round(float(s.mean()), 3),
                "std": round(float(s.std()), 3) if len(s) > 1 else 0.0,
                "min": round(float(s.min()), 3),
                "median": round(float(s.median()), 3),
                "max": round(float(s.max()), 3),
            })

        # Grade distributions (G1, G2, G3)
        grade_distributions = {}
        for g_label, g_col in [("G1", info["g1_col"]), ("G2", info["g2_col"]), ("G3", info["g3_col"])]:
            if g_col and g_col in df.columns and pd.api.types.is_numeric_dtype(df[g_col]):
                counts = df[g_col].dropna().astype(int).value_counts().sort_index()
                grade_distributions[g_label] = [
                    {"grade": int(k), "count": int(v)} for k, v in counts.items()
                ]

        # Correlation matrix (top numeric features + grades + passed)
        corr_df = df[numeric_cols].copy()
        corr_df["passed"] = y
        corr_matrix = corr_df.corr(numeric_only=True).fillna(0.0)
        # Keep top 12 columns most correlated with 'passed' for clean heatmap
        top_corr_cols = (
            corr_matrix["passed"].abs().sort_values(ascending=False).head(12).index.tolist()
        )
        sub_corr = corr_matrix.loc[top_corr_cols, top_corr_cols]
        correlation_data = {
            "columns": top_corr_cols,
            "matrix": [
                [round(float(sub_corr.iloc[i, j]), 3) for j in range(len(top_corr_cols))]
                for i in range(len(top_corr_cols))
            ],
        }

        # Feature distributions for key numeric/categorical features
        feature_histograms = {}
        for col in ["studytime", "failures", "absences", "age", "Medu", "goout"]:
            if col in df.columns:
                vc = df[col].value_counts().sort_index().head(15)
                feature_histograms[col] = [
                    {"label": str(k), "count": int(v)} for k, v in vc.items()
                ]

        return {
            "meta": self.get_active_meta(),
            "total_records": total,
            "pass_count": pass_count,
            "fail_count": fail_count,
            "pass_percentage": pass_pct,
            "fail_percentage": fail_pct,
            "total_columns": int(len(df.columns)),
            "early_feature_count": len(early_features),
            "grade_feature_count": len(grade_features),
            "early_features": early_features,
            "grade_features": grade_features,
            "all_columns": list(df.columns),
            "dtypes": dtypes,
            "data_quality": {
                "total_missing_cells": total_missing,
                "missing_by_column": missing_by_col,
                "duplicate_rows": duplicate_rows,
                "invalid_value_checks": invalid_checks,
                "completeness_pct": round(100.0 * (1.0 - total_missing / max(1, total * len(df.columns))), 2),
            },
            "descriptive_stats": descriptive_stats,
            "grade_distributions": grade_distributions,
            "correlation": correlation_data,
            "feature_histograms": feature_histograms,
        }

    def get_preview(
        self,
        search: str = "",
        outcome_filter: str = "all",
        columns: Optional[List[str]] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> Dict[str, Any]:
        df, y, info = self.get_dataframe_and_target()
        work = df.copy()
        work["_outcome"] = np.where(y == 1, "Pass", "Fail")

        if outcome_filter.lower() == "pass":
            work = work[work["_outcome"] == "Pass"]
        elif outcome_filter.lower() == "fail":
            work = work[work["_outcome"] == "Fail"]

        if search.strip():
            q = search.strip().lower()
            mask = work.astype(str).apply(lambda col: col.str.lower().str.contains(q, na=False)).any(axis=1)
            work = work[mask]

        total_filtered = int(len(work))
        selected_cols = [c for c in (columns or list(df.columns)) if c in df.columns]
        if "_outcome" not in selected_cols:
            selected_cols_with_outcome = selected_cols + ["_outcome"]
        else:
            selected_cols_with_outcome = selected_cols

        sliced = work[selected_cols_with_outcome].iloc[offset : offset + limit]
        records = sliced.replace({np.nan: None}).to_dict(orient="records")

        return {
            "total_filtered": total_filtered,
            "columns": selected_cols,
            "records": records,
        }

    def export_filtered_csv(self, search: str = "", outcome_filter: str = "all") -> str:
        df, y, _ = self.get_dataframe_and_target()
        work = df.copy()
        work["outcome"] = np.where(y == 1, "Pass", "Fail")
        if outcome_filter.lower() == "pass":
            work = work[work["outcome"] == "Pass"]
        elif outcome_filter.lower() == "fail":
            work = work[work["outcome"] == "Fail"]
        if search.strip():
            q = search.strip().lower()
            mask = work.astype(str).apply(lambda col: col.str.lower().str.contains(q, na=False)).any(axis=1)
            work = work[mask]
        return work.to_csv(index=False)

    def compute_drift_report(self, compare_dataset_id: Optional[str] = None) -> Dict[str, Any]:
        """
        Compares feature distributions between the active dataset (baseline/training)
        and either a comparison dataset or a recent holdout slice.
        Explicitly notes that feature distribution shift does not prove concept drift without labels.
        """
        base_df, _, base_info = self.get_dataframe_and_target()
        if compare_dataset_id and compare_dataset_id in self.datasets and compare_dataset_id != self.active_dataset_id:
            comp_df, _, comp_info = self.get_dataframe_and_target(compare_dataset_id)
            comp_label = comp_info["name"]
        else:
            # Compare second half vs first half as temporal batch simulation if only one dataset
            mid = len(base_df) // 2
            comp_df = base_df.iloc[mid:].copy()
            base_df = base_df.iloc[:mid].copy()
            comp_label = f"{base_info['name']} (Second Half Batch)"

        numeric_cols = [c for c in base_df.select_dtypes(include=[np.number]).columns if c != base_info["target_col"]]
        shifts = []
        for col in numeric_cols[:12]:
            if col not in comp_df.columns:
                continue
            b = pd.to_numeric(base_df[col], errors="coerce").dropna()
            c = pd.to_numeric(comp_df[col], errors="coerce").dropna()
            if len(b) < 5 or len(c) < 5:
                continue
            b_mean, c_mean = float(b.mean()), float(c.mean())
            b_std = float(b.std()) or 1.0
            std_shift = abs(c_mean - b_mean) / b_std
            status = "Stable"
            if std_shift > 0.35:
                status = "Moderate Shift"
            if std_shift > 0.7:
                status = "Notable Shift"
            shifts.append({
                "feature": col,
                "baseline_mean": round(b_mean, 3),
                "incoming_mean": round(c_mean, 3),
                "standardized_diff": round(std_shift, 3),
                "status": status,
            })

        return {
            "baseline_name": base_info["name"],
            "incoming_name": comp_label,
            "features_analyzed": len(shifts),
            "notable_shifts": sum(1 for s in shifts if s["status"] != "Stable"),
            "feature_shifts": shifts,
            "methodology_note": (
                "Distribution shift is measured via standardized mean difference (|μ_new - μ_base| / σ_base). "
                "Covariate shift alone does not establish concept drift; labelled final outcomes (G3) are required "
                "to confirm whether the relationship between features and Pass/Fail has changed."
            ),
        }
