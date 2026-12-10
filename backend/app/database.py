import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from .config import DB_PATH


def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                mode TEXT NOT NULL,
                algorithm TEXT NOT NULL,
                dataset_name TEXT NOT NULL,
                predicted_outcome TEXT NOT NULL,
                pass_probability REAL NOT NULL,
                fail_probability REAL NOT NULL,
                risk_category TEXT NOT NULL,
                confidence REAL NOT NULL,
                input_json TEXT NOT NULL,
                top_factors_json TEXT NOT NULL,
                is_demo INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS experiments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                name TEXT NOT NULL,
                dataset_version TEXT NOT NULL,
                dataset_rows INTEGER NOT NULL,
                algorithm TEXT NOT NULL,
                include_grades INTEGER NOT NULL,
                selected_features_json TEXT NOT NULL,
                random_seed INTEGER NOT NULL,
                test_size REAL NOT NULL,
                accuracy REAL NOT NULL,
                precision_score REAL NOT NULL,
                recall_score REAL NOT NULL,
                f1_score REAL NOT NULL,
                roc_auc REAL,
                brier_score REAL,
                is_demo INTEGER NOT NULL DEFAULT 1,
                notes TEXT DEFAULT ''
            )
            """
        )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS interventions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                prediction_id INTEGER,
                student_label TEXT NOT NULL,
                risk_category TEXT NOT NULL,
                actions_json TEXT NOT NULL,
                completed_actions_json TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                notes TEXT DEFAULT ''
            )
            """
        )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS user_preferences (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )
        conn.commit()


@contextmanager
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def log_prediction(
    mode: str,
    algorithm: str,
    dataset_name: str,
    predicted_outcome: str,
    pass_probability: float,
    fail_probability: float,
    risk_category: str,
    confidence: float,
    input_data: Dict[str, Any],
    top_factors: List[Dict[str, Any]],
    is_demo: bool,
) -> int:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO predictions (
                created_at, mode, algorithm, dataset_name, predicted_outcome,
                pass_probability, fail_probability, risk_category, confidence,
                input_json, top_factors_json, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                utc_now_iso(),
                mode,
                algorithm,
                dataset_name,
                predicted_outcome,
                round(pass_probability, 4),
                round(fail_probability, 4),
                risk_category,
                round(confidence, 4),
                json.dumps(input_data),
                json.dumps(top_factors),
                1 if is_demo else 0,
            ),
        )
        conn.commit()
        return cur.lastrowid


def get_recent_predictions(limit: int = 10) -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM predictions ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
        result = []
        for r in rows:
            item = dict(r)
            item["input_data"] = json.loads(item.pop("input_json"))
            item["top_factors"] = json.loads(item.pop("top_factors_json"))
            item["is_demo"] = bool(item["is_demo"])
            result.append(item)
        return result


def get_prediction_count() -> int:
    with get_db() as conn:
        row = conn.execute("SELECT COUNT(*) as cnt FROM predictions").fetchone()
        return int(row["cnt"]) if row else 0


def save_experiment(exp: Dict[str, Any]) -> int:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO experiments (
                created_at, name, dataset_version, dataset_rows, algorithm,
                include_grades, selected_features_json, random_seed, test_size,
                accuracy, precision_score, recall_score, f1_score, roc_auc,
                brier_score, is_demo, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                utc_now_iso(),
                exp["name"],
                exp["dataset_version"],
                exp["dataset_rows"],
                exp["algorithm"],
                1 if exp["include_grades"] else 0,
                json.dumps(exp["selected_features"]),
                exp["random_seed"],
                exp["test_size"],
                exp["accuracy"],
                exp["precision_score"],
                exp["recall_score"],
                exp["f1_score"],
                exp.get("roc_auc"),
                exp.get("brier_score"),
                1 if exp.get("is_demo", True) else 0,
                exp.get("notes", ""),
            ),
        )
        conn.commit()
        return cur.lastrowid


def list_experiments(limit: int = 50) -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM experiments ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
        result = []
        for r in rows:
            item = dict(r)
            item["selected_features"] = json.loads(item.pop("selected_features_json"))
            item["include_grades"] = bool(item["include_grades"])
            item["is_demo"] = bool(item["is_demo"])
            result.append(item)
        return result


def save_intervention(
    student_label: str,
    risk_category: str,
    actions: List[str],
    prediction_id: Optional[int] = None,
    notes: str = "",
) -> int:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO interventions (
                created_at, prediction_id, student_label, risk_category,
                actions_json, completed_actions_json, status, notes
            ) VALUES (?, ?, ?, ?, ?, ?, 'active', ?)
            """,
            (
                utc_now_iso(),
                prediction_id,
                student_label,
                risk_category,
                json.dumps(actions),
                json.dumps([]),
                notes,
            ),
        )
        conn.commit()
        return cur.lastrowid


def list_interventions() -> List[Dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute("SELECT * FROM interventions ORDER BY id DESC").fetchall()
        res = []
        for r in rows:
            item = dict(r)
            item["actions"] = json.loads(item.pop("actions_json"))
            item["completed_actions"] = json.loads(item.pop("completed_actions_json"))
            res.append(item)
        return res


def update_intervention_progress(
    intervention_id: int, completed_actions: List[str], status: str, notes: str
) -> bool:
    with get_db() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            UPDATE interventions
            SET completed_actions_json = ?, status = ?, notes = ?
            WHERE id = ?
            """,
            (json.dumps(completed_actions), status, notes, intervention_id),
        )
        conn.commit()
        return cur.rowcount > 0
