from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field

from .config import (
    DEFAULT_RANDOM_SEED,
    DEFAULT_TEST_SIZE,
    GRADE_FEATURES,
    MAX_UPLOAD_SIZE_BYTES,
    PASS_THRESHOLD,
    SUPPORTED_ALGORITHMS,
    UCI_FEATURE_SCHEMA,
)
from .database import (
    get_prediction_count,
    get_recent_predictions,
    init_db,
    list_experiments,
    list_interventions,
    log_prediction,
    save_experiment,
    save_intervention,
    update_intervention_progress,
)
from .ml.dataset_manager import DatasetManager
from .ml.model_manager import ModelManager
from .ml.reports import (
    generate_comparison_csv,
    generate_comparison_pdf,
    generate_dataset_pdf,
    generate_prediction_pdf,
)

app = FastAPI(
    title="EduRisk AI – Academic Risk Intelligence & Model Reliability Platform",
    version="1.0.0",
    description="Research-oriented academic risk prediction and G1/G2 model reliability platform.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()
dataset_manager = DatasetManager()
model_manager = ModelManager(dataset_manager)


class PredictRequest(BaseModel):
    mode: str = Field(default="early", pattern="^(early|grade_informed)$")
    algorithm: Optional[str] = None
    features: Dict[str, Any]


class SimulateRequest(BaseModel):
    mode: str = Field(default="early", pattern="^(early|grade_informed)$")
    algorithm: Optional[str] = None
    original_features: Dict[str, Any]
    modified_features: Dict[str, Any]


class ExperimentCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    algorithm: str = "random_forest"
    include_grades: bool = False
    random_seed: int = DEFAULT_RANDOM_SEED
    test_size: float = Field(default=DEFAULT_TEST_SIZE, ge=0.1, le=0.4)
    notes: str = ""


class InterventionCreateRequest(BaseModel):
    student_label: str = Field(min_length=1, max_length=80)
    risk_category: str
    actions: List[str]
    prediction_id: Optional[int] = None
    notes: str = ""


class InterventionUpdateRequest(BaseModel):
    completed_actions: List[str]
    status: str = Field(default="active", pattern="^(active|completed|monitoring)$")
    notes: str = ""


class DatasetSelectRequest(BaseModel):
    dataset_id: str


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    meta = dataset_manager.get_active_meta()
    return {
        "status": "ok",
        "service": "EduRisk AI Backend",
        "active_dataset": meta["name"],
        "is_demo": meta["is_demo"],
        "supported_algorithms": SUPPORTED_ALGORITHMS,
    }


@app.get("/api/schema")
def get_schema() -> Dict[str, Any]:
    return {
        "early_features": UCI_FEATURE_SCHEMA,
        "grade_features": GRADE_FEATURES,
        "supported_algorithms": SUPPORTED_ALGORITHMS,
        "pass_threshold": PASS_THRESHOLD,
    }


@app.get("/api/dashboard")
def get_dashboard(algorithm: Optional[str] = None) -> Dict[str, Any]:
    summary = dataset_manager.get_summary()
    comparison = model_manager.get_comparison(algorithm)
    recent = get_recent_predictions(limit=8)
    total_predictions = get_prediction_count()

    ma = comparison["model_a"]
    mb = comparison["model_b"]
    acc_delta = comparison["deltas_percentage_points"].get("accuracy", 0.0)
    rec_delta = comparison["deltas_percentage_points"].get("fail_recall", 0.0)

    # Academic risk distribution across the dataset using Model A probabilities on test set
    bundle = model_manager.get_or_train_bundle(algorithm)
    probs_a = bundle["model_a"]["y_prob"]
    fail_probs = 1.0 - probs_a
    risk_dist = [
        {"category": "Low Risk (<35%)", "count": int((fail_probs < 0.35).sum())},
        {"category": "Moderate Risk (35–60%)", "count": int(((fail_probs >= 0.35) & (fail_probs < 0.60)).sum())},
        {"category": "High Risk (>=60%)", "count": int((fail_probs >= 0.60).sum())},
    ]

    highlights = [
        f"Model A (early, no G1/G2) achieves {ma['metrics']['accuracy']*100:.1f}% accuracy and {ma['metrics']['fail_recall']*100:.1f}% Fail-class recall on the stratified test split (n={comparison['test_size']}).",
    ]
    if mb:
        highlights.append(
            f"Adding G1 & G2 in Model B shifts accuracy by {'+' if acc_delta >= 0 else ''}{acc_delta:.1f} pp to {mb['metrics']['accuracy']*100:.1f}%, and Fail recall by {'+' if rec_delta >= 0 else ''}{rec_delta:.1f} pp."
        )
    highlights.append(
        f"False Negative Alert: Model A missed {ma['confusion_matrix']['missed_failures']} of {ma['confusion_matrix']['actual_failures']} failing students in the test set ({ma['confusion_matrix']['missed_failure_rate_pct']}%)."
    )

    return {
        "meta": summary["meta"],
        "kpis": {
            "total_records": summary["total_records"],
            "pass_count": summary["pass_count"],
            "fail_count": summary["fail_count"],
            "pass_percentage": summary["pass_percentage"],
            "fail_percentage": summary["fail_percentage"],
            "early_feature_count": summary["early_feature_count"],
            "total_predictions": total_predictions,
            "model_a_metrics": ma["metrics"],
            "model_b_metrics": mb["metrics"] if mb else None,
        },
        "pass_fail_distribution": [
            {"name": "Pass (G3 >= 10)", "value": summary["pass_count"]},
            {"name": "Fail (G3 < 10)", "value": summary["fail_count"]},
        ],
        "risk_distribution": risk_dist,
        "model_comparison_summary": {
            "model_a": ma["metrics"],
            "model_b": mb["metrics"] if mb else None,
            "deltas": comparison["deltas_percentage_points"],
            "confusion_a": ma["confusion_matrix"],
            "confusion_b": mb["confusion_matrix"] if mb else None,
        },
        "top_influential_features": ma["top_features"][:8],
        "recent_predictions": recent,
        "research_highlights": highlights,
        "reliability_meter": {
            "predictive_accuracy": ma["metrics"]["accuracy"],
            "fail_recall": ma["metrics"]["fail_recall"],
            "brier_score": ma["metrics"]["brier_score"],
            "evaluation_sample_size": comparison["test_size"],
            "missed_failures": ma["confusion_matrix"]["missed_failures"],
            "actual_failures": ma["confusion_matrix"]["actual_failures"],
        },
    }


@app.get("/api/datasets")
def list_available_datasets() -> Dict[str, Any]:
    return {"datasets": dataset_manager.list_datasets()}


@app.post("/api/datasets/select")
def select_active_dataset(req: DatasetSelectRequest) -> Dict[str, Any]:
    try:
        meta = dataset_manager.select_dataset(req.dataset_id)
        model_manager.invalidate_cache()
        return {"meta": meta}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/dataset/upload")
async def upload_dataset(
    file: UploadFile = File(...),
    g1_col: Optional[str] = Form("G1"),
    g2_col: Optional[str] = Form("G2"),
    g3_col: Optional[str] = Form("G3"),
    target_col: Optional[str] = Form("G3"),
    pass_threshold: int = Form(PASS_THRESHOLD),
) -> Dict[str, Any]:
    content = await file.read()
    if len(content) > MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds 10 MB upload limit.")
    try:
        meta = dataset_manager.upload_dataset(
            filename=file.filename or "uploaded.csv",
            content=content,
            g1_col=g1_col,
            g2_col=g2_col,
            g3_col=g3_col,
            target_col=target_col,
            pass_threshold=pass_threshold,
        )
        model_manager.invalidate_cache()
        return {"status": "uploaded", "meta": meta}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse uploaded file: {exc}")


@app.get("/api/dataset/summary")
def get_dataset_summary() -> Dict[str, Any]:
    return dataset_manager.get_summary()


@app.get("/api/dataset/preview")
def get_dataset_preview(
    search: str = "",
    outcome: str = "all",
    columns: Optional[str] = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> Dict[str, Any]:
    col_list = [c.strip() for c in columns.split(",") if c.strip()] if columns else None
    return dataset_manager.get_preview(
        search=search, outcome_filter=outcome, columns=col_list, limit=limit, offset=offset
    )


@app.get("/api/dataset/export")
def export_dataset_csv(search: str = "", outcome: str = "all"):
    csv_text = dataset_manager.export_filtered_csv(search=search, outcome_filter=outcome)
    return StreamingResponse(
        iter([csv_text]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=edurisk_filtered_dataset.csv"},
    )


@app.get("/api/dataset/drift")
def get_dataset_drift(compare_dataset_id: Optional[str] = None) -> Dict[str, Any]:
    return dataset_manager.compute_drift_report(compare_dataset_id)


@app.post("/api/predict")
def predict_student(req: PredictRequest) -> Dict[str, Any]:
    try:
        result = model_manager.predict_student(
            input_data=req.features, mode=req.mode, algorithm=req.algorithm
        )
        pred_id = log_prediction(
            mode=result["mode"],
            algorithm=result["algorithm"],
            dataset_name=result["dataset_name"],
            predicted_outcome=result["predicted_outcome"],
            pass_probability=result["pass_probability"],
            fail_probability=result["fail_probability"],
            risk_category=result["risk_category"],
            confidence=result["confidence"],
            input_data=result["used_features"],
            top_factors=result["top_factors"],
            is_demo=result["is_demo"],
        )
        result["prediction_id"] = pred_id
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/predictions/recent")
def recent_predictions(limit: int = Query(default=15, ge=1, le=100)) -> Dict[str, Any]:
    return {"predictions": get_recent_predictions(limit=limit)}


@app.get("/api/models/comparison")
def models_comparison(algorithm: Optional[str] = None) -> Dict[str, Any]:
    try:
        return model_manager.get_comparison(algorithm)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/models/evaluation")
def models_evaluation(algorithm: Optional[str] = None, include_grades: bool = False) -> Dict[str, Any]:
    try:
        bundle = model_manager.get_or_train_bundle(algorithm)
        target_m = bundle["model_b"] if (include_grades and bundle["model_b"]) else bundle["model_a"]
        all_algos = model_manager.get_all_algorithms_comparison(include_grades=include_grades)
        return {
            "dataset_name": bundle["dataset_name"],
            "is_demo": bundle["is_demo"],
            "algorithm": bundle["algorithm"],
            "algorithm_name": bundle["algorithm_name"],
            "include_grades": include_grades and bundle["has_grades"],
            "train_size": target_m["train_size"],
            "test_size": target_m["test_size"],
            "split_methodology": f"Stratified 80/20 Train/Test Split (seed={bundle['seed']}) + 5-fold Stratified CV on training set. Preprocessing fit strictly on training fold.",
            "metrics": target_m["metrics"],
            "confusion_matrix": target_m["confusion_matrix"],
            "roc_curve": target_m["roc_curve"],
            "pr_curve": target_m["pr_curve"],
            "classification_report": target_m["classification_report"],
            "algorithm_comparison": all_algos,
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/models/threshold")
def models_threshold(
    threshold: float = Query(default=0.5, ge=0.1, le=0.9),
    include_grades: bool = False,
    algorithm: Optional[str] = None,
) -> Dict[str, Any]:
    return model_manager.evaluate_threshold(threshold=threshold, include_grades=include_grades, algorithm=algorithm)


@app.get("/api/models/feature-importance")
def models_feature_importance(algorithm: Optional[str] = None) -> Dict[str, Any]:
    bundle = model_manager.get_or_train_bundle(algorithm)
    ma = bundle["model_a"]
    mb = bundle["model_b"]
    return {
        "dataset_name": bundle["dataset_name"],
        "is_demo": bundle["is_demo"],
        "algorithm_name": bundle["algorithm_name"],
        "method": "Permutation Importance (F1-score on stratified test set, 8 repeats)",
        "model_a_importance": ma["feature_importance"],
        "model_b_importance": mb["feature_importance"] if mb else [],
        "disclaimer": (
            "Feature importance measures predictive contribution to the model's output on the evaluation split; "
            "it does not prove causal relationships."
        ),
    }


@app.get("/api/models/subgroups")
def models_subgroups(algorithm: Optional[str] = None) -> Dict[str, Any]:
    return {"subgroups": model_manager.get_subgroup_analysis(algorithm)}


@app.get("/api/models/stress-test")
def models_stress_test(algorithm: Optional[str] = None) -> Dict[str, Any]:
    return {"scenarios": model_manager.run_stress_test(algorithm)}


@app.post("/api/simulate")
def simulate_what_if(req: SimulateRequest) -> Dict[str, Any]:
    orig = model_manager.predict_student(req.original_features, mode=req.mode, algorithm=req.algorithm)
    mod = model_manager.predict_student(req.modified_features, mode=req.mode, algorithm=req.algorithm)
    delta_pass = round(mod["pass_probability"] - orig["pass_probability"], 4)
    return {
        "original": orig,
        "modified": mod,
        "pass_probability_delta": delta_pass,
        "fail_probability_delta": round(-delta_pass, 4),
        "disclaimer": (
            "Hypothetical what-if scenarios show how the statistical model responds to changed inputs; "
            "they do not establish that changing one variable causes a student to pass."
        ),
    }


@app.post("/api/experiments")
def create_experiment(req: ExperimentCreateRequest) -> Dict[str, Any]:
    bundle = model_manager.get_or_train_bundle(
        algorithm=req.algorithm, seed=req.random_seed, test_size=req.test_size
    )
    m = bundle["model_b"] if (req.include_grades and bundle["model_b"]) else bundle["model_a"]
    exp_id = save_experiment({
        "name": req.name,
        "dataset_version": bundle["dataset_name"],
        "dataset_rows": m["train_size"] + m["test_size"],
        "algorithm": bundle["algorithm"],
        "include_grades": req.include_grades and bundle["has_grades"],
        "selected_features": m["features"],
        "random_seed": req.random_seed,
        "test_size": req.test_size,
        "accuracy": m["metrics"]["accuracy"],
        "precision_score": m["metrics"]["precision"],
        "recall_score": m["metrics"]["recall"],
        "f1_score": m["metrics"]["f1_score"],
        "roc_auc": m["metrics"]["roc_auc"],
        "brier_score": m["metrics"]["brier_score"],
        "is_demo": bundle["is_demo"],
        "notes": req.notes,
    })
    return {"id": exp_id, "status": "saved"}


@app.get("/api/experiments")
def get_experiments() -> Dict[str, Any]:
    return {"experiments": list_experiments()}


@app.get("/api/interventions")
def get_interventions() -> Dict[str, Any]:
    return {"interventions": list_interventions()}


@app.post("/api/interventions")
def create_intervention(req: InterventionCreateRequest) -> Dict[str, Any]:
    new_id = save_intervention(
        student_label=req.student_label,
        risk_category=req.risk_category,
        actions=req.actions,
        prediction_id=req.prediction_id,
        notes=req.notes,
    )
    return {"id": new_id, "status": "created"}


@app.patch("/api/interventions/{intervention_id}")
def patch_intervention(intervention_id: int, req: InterventionUpdateRequest) -> Dict[str, Any]:
    ok = update_intervention_progress(
        intervention_id=intervention_id,
        completed_actions=req.completed_actions,
        status=req.status,
        notes=req.notes,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="Intervention record not found.")
    return {"status": "updated"}


@app.get("/api/research/insights")
def get_research_insights(algorithm: Optional[str] = None) -> Dict[str, Any]:
    comp = model_manager.get_comparison(algorithm)
    ma = comp["model_a"]
    mb = comp["model_b"]
    deltas = comp["deltas_percentage_points"]

    top_a = ma["top_features"][:5]
    top_b = mb["top_features"][:5] if mb else []

    acc_diff = deltas.get("accuracy", 0.0)
    f1_diff = deltas.get("f1_score", 0.0)
    fail_rec_a = ma["metrics"]["fail_recall"]
    fail_rec_b = mb["metrics"]["fail_recall"] if mb else None

    questions = [
        {
            "id": "RQ1",
            "question": "Does excluding G1 and G2 significantly affect predictive performance?",
            "answer": (
                f"Yes: on {comp['dataset_name']} ({comp['algorithm_name']}), excluding G1 and G2 changes accuracy by "
                f"{-acc_diff:+.1f} percentage points (Model B: {mb['metrics']['accuracy']*100:.1f}% vs Model A: {ma['metrics']['accuracy']*100:.1f}%) "
                f"and F1-score by {-f1_diff:+.1f} pp."
                if mb
                else "G1/G2 columns are not present in the active dataset, so Model B could not be compared."
            ),
            "evidence": {
                "model_a_accuracy": ma["metrics"]["accuracy"],
                "model_b_accuracy": mb["metrics"]["accuracy"] if mb else None,
                "accuracy_delta_pp": acc_diff,
            },
            "status": "Answered from Evaluation" if mb else "Pending G1/G2 Columns",
        },
        {
            "id": "RQ2",
            "question": "Which non-grade features are most influential?",
            "answer": (
                "In Model A (without G1/G2), the top non-grade predictors by permutation importance are: "
                + ", ".join(f"{f['label']} ({f['importance']:.4f})" for f in top_a[:3])
                + "."
            ),
            "evidence": {"top_non_grade_features": top_a},
            "status": "Answered from Permutation Importance",
        },
        {
            "id": "RQ3",
            "question": "Which features become more important when G1/G2 are excluded?",
            "answer": (
                "When G1 and G2 are present, they dominate permutation importance ("
                + ", ".join(f"{f['label']} ({f['importance']:.4f})" for f in top_b[:2])
                + "). Excluding them shifts reliance onto behavioral and academic-history variables such as "
                + ", ".join(f['label'] for f in top_a[:3])
                + "."
                if mb
                else "Requires Model B with G1/G2 to compare importance shift."
            ),
            "evidence": {"model_a_top": top_a, "model_b_top": top_b},
            "status": "Answered from Feature Comparison" if mb else "Pending G1/G2 Columns",
        },
        {
            "id": "RQ4",
            "question": "Does the model identify failing students effectively?",
            "answer": (
                f"Model A achieves {fail_rec_a*100:.1f}% recall on the Fail class (missed {ma['confusion_matrix']['missed_failures']} of "
                f"{ma['confusion_matrix']['actual_failures']} failing students). "
                + (
                    f"Model B achieves {fail_rec_b*100:.1f}% Fail recall."
                    if fail_rec_b is not None
                    else ""
                )
            ),
            "evidence": {
                "model_a_fail_recall": fail_rec_a,
                "model_b_fail_recall": fail_rec_b,
                "missed_failures_a": ma["confusion_matrix"]["missed_failures"],
            },
            "status": "Answered from Confusion Matrix",
        },
        {
            "id": "RQ5",
            "question": "What is the balance between early prediction usefulness and predictive performance?",
            "answer": (
                "Model B's higher accuracy relies on mid-term grades (G1/G2) that only exist late in the semester. "
                "Model A accepts lower raw accuracy in exchange for actionable lead time before mid-term failure occurs."
            ),
            "evidence": {"tradeoff_delta_pp": acc_diff},
            "status": "Core Research Synthesis",
        },
    ]

    return {
        "dataset_name": comp["dataset_name"],
        "is_demo": comp["is_demo"],
        "algorithm_name": comp["algorithm_name"],
        "research_questions": questions,
        "unanswered_questions": [
            "How well do early-risk patterns generalize across different academic years or institutions (external validity)?",
            "Does providing early-risk alerts to advisors causally improve student pass rates in a controlled intervention study?",
        ],
    }


@app.get("/api/reports")
def download_report(
    report_type: str = Query(default="comparison", pattern="^(comparison|dataset|evaluation)$"),
    fmt: str = Query(default="pdf", pattern="^(pdf|csv)$"),
    algorithm: Optional[str] = None,
):
    if report_type in ("comparison", "evaluation"):
        comp = model_manager.get_comparison(algorithm)
        if fmt == "csv":
            csv_data = generate_comparison_csv(comp)
            return StreamingResponse(
                iter([csv_data]),
                media_type="text/csv",
                headers={"Content-Disposition": f"attachment; filename=edurisk_{report_type}_report.csv"},
            )
        pdf_bytes = generate_comparison_pdf(comp)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=edurisk_{report_type}_report.pdf"},
        )
    else:
        summary = dataset_manager.get_summary()
        if fmt == "csv":
            csv_data = dataset_manager.export_filtered_csv()
            return StreamingResponse(
                iter([csv_data]),
                media_type="text/csv",
                headers={"Content-Disposition": "attachment; filename=edurisk_dataset_report.csv"},
            )
        pdf_bytes = generate_dataset_pdf(summary)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=edurisk_dataset_report.pdf"},
        )


@app.post("/api/reports/prediction")
def download_prediction_report(req: PredictRequest):
    pred = model_manager.predict_student(req.features, mode=req.mode, algorithm=req.algorithm)
    pdf_bytes = generate_prediction_pdf(pred)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=edurisk_student_prediction_report.pdf"},
    )
