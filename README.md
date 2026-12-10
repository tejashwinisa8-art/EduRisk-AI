# EduRisk AI – Academic Risk Intelligence & Model Reliability Platform

> **"Predict Early. Understand Risk. Improve Decisions."**

**Research Title:** *Early Academic Risk Prediction: Quantifying the Effect of Prior-Grade Features on Model Reliability*

## Overview

EduRisk AI is a full-stack machine learning research platform built around the **UCI Student Performance** dataset (`Pass = G3 >= 10`, `Fail = G3 < 10`). Its central experiment compares:

- **Model A (Early Academic Risk Prediction):** Trained *without* `G1` and `G2` to evaluate predictive reliability when only start-of-term student context and prior academic history are available.
- **Model B (Grade-Informed Prediction):** Trained *with* `G1` and `G2` to quantify how prior-period grades shift accuracy, recall, and feature reliance.

## Architecture

- **Frontend (`frontend/`):** React 19, TypeScript, Vite, Tailwind CSS, Recharts, Lucide Icons
- **Backend (`backend/`):** Python, FastAPI, Scikit-learn, Pandas, NumPy, Joblib, ReportLab, SQLite (`backend/data/edurisk.db`)

## Running in VS Code

1. Open this folder (`kaggle_project`) in **VS Code**.
2. **One-Click Task:** Press `Ctrl+Shift+P` &rarr; `Tasks: Run Task` &rarr; **`Start Full Stack (EduRisk AI)`**.
   - Or run in two separate VS Code terminals:
   - **Terminal 1 (Backend):**
     ```powershell
     cd backend
     .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
     ```
   - **Terminal 2 (Frontend):**
     ```powershell
     cd frontend
     npm.cmd run dev
     ```
3. Open **http://localhost:5173** in your browser.

## Using Real UCI Data & External Models

- **Real Dataset:** Place `student-mat.csv` or `student-por.csv` in `backend/data/` or upload any `.csv` / `.xlsx` file in the **Dataset Explorer** page. Until real data is loaded, the platform runs in clearly labelled **Demo Mode** using a synthetic UCI-schema sample.
- **External Models:** Place `early_model.joblib` / `grade_model.joblib` (or `.pkl`) in `backend/models/` to integrate externally trained scikit-learn pipelines.

## Running Tests

- **Backend:** `cd backend; .\.venv\Scripts\python.exe -m pytest tests\test_api.py -v`
- **Frontend:** `cd frontend; npm.cmd test`
