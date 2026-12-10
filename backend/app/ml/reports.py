import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, List

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def _build_pdf(title: str, subtitle: str, sections: List[Dict[str, Any]], is_demo: bool) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=letter, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "EduTitle", parent=styles["Heading1"], fontSize=16, textColor=colors.HexColor("#0F172A"), spaceAfter=4
    )
    sub_style = ParagraphStyle(
        "EduSub", parent=styles["Normal"], fontSize=10, textColor=colors.HexColor("#475569"), spaceAfter=12
    )
    h2_style = ParagraphStyle(
        "EduH2", parent=styles["Heading2"], fontSize=12, textColor=colors.HexColor("#1E3A8A"), spaceBefore=10, spaceAfter=6
    )
    body_style = ParagraphStyle("EduBody", parent=styles["Normal"], fontSize=9.5, leading=13, spaceAfter=6)

    story = [
        Paragraph(f"EduRisk AI — {title}", title_style),
        Paragraph(
            f"{subtitle} | Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}"
            + (" | [DEMO MODE: Synthetic Sample Data]" if is_demo else " | [Real Dataset]"),
            sub_style,
        ),
    ]

    for sec in sections:
        story.append(Paragraph(sec["heading"], h2_style))
        if sec.get("text"):
            story.append(Paragraph(sec["text"], body_style))
        if sec.get("table"):
            t = Table(sec["table"], hAlign="LEFT")
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]))
            story.append(t)
            story.append(Spacer(1, 8))

    doc.build(story)
    return buf.getvalue()


def generate_comparison_pdf(comp: Dict[str, Any]) -> bytes:
    ma = comp["model_a"]["metrics"]
    mb = comp["model_b"]["metrics"] if comp.get("model_b") else None
    deltas = comp.get("deltas_percentage_points", {})

    rows = [["Metric", "Model A (Early - No G1/G2)", "Model B (With G1/G2)", "Delta (pp)"]]
    metric_keys = [
        ("Accuracy", "accuracy"),
        ("Precision (Pass)", "precision"),
        ("Recall (Pass)", "recall"),
        ("F1-Score (Pass)", "f1_score"),
        ("Fail Recall (At-Risk)", "fail_recall"),
        ("ROC-AUC", "roc_auc"),
        ("Brier Score (Lower=Better)", "brier_score"),
    ]
    for label, key in metric_keys:
        va = ma.get(key)
        vb = mb.get(key) if mb else None
        d = deltas.get(key)
        rows.append([
            label,
            f"{va:.4f}" if va is not None else "N/A",
            f"{vb:.4f}" if vb is not None else "N/A",
            f"{'+' if d and d > 0 else ''}{d:.2f} pp" if d is not None else "N/A",
        ])

    sections = [
        {
            "heading": "Research Experiment Overview",
            "text": (
                f"Dataset: {comp['dataset_name']} | Algorithm: {comp['algorithm_name']} | "
                f"Train Size: {comp['train_size']} | Stratified Test Size: {comp['test_size']}."
            ),
            "table": rows,
        },
        {
            "heading": "Early Prediction Trade-off Summary",
            "text": (
                "Model B incorporates prior-period grades (G1 and G2), which typically increases predictive accuracy "
                "because prior grades are strong temporal precursors of final grade G3. However, Model A operates "
                "before G1/G2 exist, enabling earlier academic intervention when support can have the greatest impact."
            ),
        },
    ]
    return _build_pdf("G1/G2 Model Comparison Report", comp["dataset_name"], sections, comp["is_demo"])


def generate_comparison_csv(comp: Dict[str, Any]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["metric", "model_a_early", "model_b_grade_informed", "delta_percentage_points"])
    ma = comp["model_a"]["metrics"]
    mb = comp["model_b"]["metrics"] if comp.get("model_b") else {}
    deltas = comp.get("deltas_percentage_points", {})
    for key in ["accuracy", "precision", "recall", "f1_score", "fail_recall", "roc_auc", "brier_score"]:
        writer.writerow([key, ma.get(key), mb.get(key), deltas.get(key)])
    return buf.getvalue()


def generate_dataset_pdf(summary: Dict[str, Any]) -> bytes:
    meta = summary["meta"]
    dq = summary["data_quality"]
    rows = [
        ["Property", "Value"],
        ["Dataset Name", meta["name"]],
        ["Total Records", str(summary["total_records"])],
        ["Total Columns", str(summary["total_columns"])],
        ["Pass Count (G3 >= 10)", f"{summary['pass_count']} ({summary['pass_percentage']}%)"],
        ["Fail Count (G3 < 10)", f"{summary['fail_count']} ({summary['fail_percentage']}%)"],
        ["Completeness", f"{dq['completeness_pct']}%"],
        ["Missing Cells", str(dq["total_missing_cells"])],
        ["Duplicate Rows", str(dq["duplicate_rows"])],
    ]
    sections = [
        {"heading": "Dataset & Quality Summary", "table": rows},
    ]
    return _build_pdf("Dataset Analysis & Quality Report", meta["source"], sections, meta["is_demo"])


def generate_prediction_pdf(pred: Dict[str, Any]) -> bytes:
    rows = [
        ["Field", "Value"],
        ["Mode", pred["mode_label"]],
        ["Algorithm", pred["algorithm_name"]],
        ["Predicted Outcome", pred["predicted_outcome"]],
        ["Pass Probability", f"{pred['pass_probability'] * 100:.1f}%"],
        ["Fail Probability", f"{pred['fail_probability'] * 100:.1f}%"],
        ["Academic Risk Category", pred["risk_category"]],
        ["Confidence", f"{pred['confidence'] * 100:.1f}%"],
    ]
    factor_rows = [["Feature", "Value", "Impact on Pass Prob", "Direction"]]
    for f in pred.get("top_factors", []):
        factor_rows.append([
            f["label"],
            str(f["value"]),
            f"{'+' if f['impact_on_pass_prob'] > 0 else ''}{f['impact_on_pass_prob'] * 100:.1f} pp",
            f["direction"],
        ])
    sections = [
        {"heading": "Prediction Summary", "table": rows, "text": pred["disclaimer"]},
        {"heading": "Top Contributing Factors", "table": factor_rows if len(factor_rows) > 1 else None},
    ]
    return _build_pdf("Individual Student Risk Prediction Report", pred["dataset_name"], sections, pred["is_demo"])
