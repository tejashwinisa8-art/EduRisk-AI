from app.main import (
    PredictRequest,
    SimulateRequest,
    download_report,
    get_dashboard,
    get_research_insights,
    health_check,
    models_comparison,
    predict_student,
    simulate_what_if,
)


def test_health_endpoint():
    data = health_check()
    assert data["status"] == "ok"
    assert "supported_algorithms" in data


def test_dashboard_endpoint():
    data = get_dashboard()
    assert data["kpis"]["total_records"] > 0
    assert "model_a_metrics" in data["kpis"]


def test_g1_g2_comparison_endpoint():
    data = models_comparison(algorithm="logistic_regression")
    assert data["model_a"]["features_count"] < data["model_b"]["features_count"]
    assert "accuracy" in data["model_a"]["metrics"]
    assert "accuracy" in data["model_b"]["metrics"]


def test_early_prediction_excludes_grades():
    req = PredictRequest(
        mode="early",
        algorithm="random_forest",
        features={"age": 17, "studytime": 2, "failures": 0, "absences": 4, "G1": 18, "G2": 18},
    )
    data = predict_student(req)
    assert data["mode"] == "early"
    assert "G1" not in data["used_features"]
    assert "G2" not in data["used_features"]
    assert data["predicted_outcome"] in ("Pass", "Fail")


def test_what_if_simulation():
    req = SimulateRequest(
        mode="early",
        algorithm="logistic_regression",
        original_features={"studytime": 1, "absences": 15, "failures": 2},
        modified_features={"studytime": 4, "absences": 0, "failures": 0},
    )
    data = simulate_what_if(req)
    assert "pass_probability_delta" in data


def test_research_insights_and_reports():
    insights = get_research_insights()
    assert len(insights["research_questions"]) == 5

    pdf_res = download_report(report_type="comparison", fmt="pdf")
    assert pdf_res.media_type == "application/pdf"
    assert len(pdf_res.body) > 500
