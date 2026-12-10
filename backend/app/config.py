from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"
DB_PATH = DATA_DIR / "edurisk.db"

DATA_DIR.mkdir(parents=True, exist_ok=True)
MODELS_DIR.mkdir(parents=True, exist_ok=True)

MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
PASS_THRESHOLD = 10
DEFAULT_RANDOM_SEED = 42
DEFAULT_TEST_SIZE = 0.2

SUPPORTED_ALGORITHMS = {
    "logistic_regression": "Logistic Regression",
    "decision_tree": "Decision Tree",
    "random_forest": "Random Forest",
    "svm": "Support Vector Machine (RBF)",
    "gradient_boosting": "Gradient Boosting",
}

UCI_FEATURE_SCHEMA = [
    {"name": "school", "label": "School", "type": "categorical", "options": ["GP", "MS"], "default": "GP", "description": "Student's school (GP: Gabriel Pereira, MS: Mousinho da Silveira)"},
    {"name": "sex", "label": "Sex", "type": "categorical", "options": ["F", "M"], "default": "F", "description": "Student's sex (F: female, M: male)"},
    {"name": "age", "label": "Age", "type": "numeric", "min": 15, "max": 22, "step": 1, "default": 17, "description": "Student's age (15 to 22)"},
    {"name": "address", "label": "Home Address Type", "type": "categorical", "options": ["U", "R"], "default": "U", "description": "Urban (U) or Rural (R)"},
    {"name": "famsize", "label": "Family Size", "type": "categorical", "options": ["LE3", "GT3"], "default": "GT3", "description": "LE3 (<= 3) or GT3 (> 3)"},
    {"name": "Pstatus", "label": "Parent Cohabitation Status", "type": "categorical", "options": ["T", "A"], "default": "T", "description": "Living together (T) or Apart (A)"},
    {"name": "Medu", "label": "Mother's Education", "type": "numeric", "min": 0, "max": 4, "step": 1, "default": 2, "description": "0: none, 1: primary, 2: 5th-9th, 3: secondary, 4: higher"},
    {"name": "Fedu", "label": "Father's Education", "type": "numeric", "min": 0, "max": 4, "step": 1, "default": 2, "description": "0: none, 1: primary, 2: 5th-9th, 3: secondary, 4: higher"},
    {"name": "Mjob", "label": "Mother's Job", "type": "categorical", "options": ["teacher", "health", "services", "at_home", "other"], "default": "other", "description": "Mother's occupation"},
    {"name": "Fjob", "label": "Father's Job", "type": "categorical", "options": ["teacher", "health", "services", "at_home", "other"], "default": "other", "description": "Father's occupation"},
    {"name": "reason", "label": "Reason to Choose School", "type": "categorical", "options": ["home", "reputation", "course", "other"], "default": "course", "description": "Primary reason for school choice"},
    {"name": "guardian", "label": "Guardian", "type": "categorical", "options": ["mother", "father", "other"], "default": "mother", "description": "Student's primary guardian"},
    {"name": "traveltime", "label": "Home-to-School Travel Time", "type": "numeric", "min": 1, "max": 4, "step": 1, "default": 1, "description": "1: <15m, 2: 15-30m, 3: 30m-1h, 4: >1h"},
    {"name": "studytime", "label": "Weekly Study Time", "type": "numeric", "min": 1, "max": 4, "step": 1, "default": 2, "description": "1: <2h, 2: 2-5h, 3: 5-10h, 4: >10h"},
    {"name": "failures", "label": "Past Class Failures", "type": "numeric", "min": 0, "max": 4, "step": 1, "default": 0, "description": "Number of past class failures (0 to 4)"},
    {"name": "schoolsup", "label": "Extra Educational Support", "type": "categorical", "options": ["yes", "no"], "default": "no", "description": "School-provided extra educational support"},
    {"name": "famsup", "label": "Family Educational Support", "type": "categorical", "options": ["yes", "no"], "default": "yes", "description": "Family educational support"},
    {"name": "paid", "label": "Extra Paid Classes", "type": "categorical", "options": ["yes", "no"], "default": "no", "description": "Extra paid classes within the course subject"},
    {"name": "activities", "label": "Extra-curricular Activities", "type": "categorical", "options": ["yes", "no"], "default": "yes", "description": "Participation in extra-curricular activities"},
    {"name": "nursery", "label": "Attended Nursery School", "type": "categorical", "options": ["yes", "no"], "default": "yes", "description": "Attended nursery school"},
    {"name": "higher", "label": "Wants Higher Education", "type": "categorical", "options": ["yes", "no"], "default": "yes", "description": "Plans to pursue higher education"},
    {"name": "internet", "label": "Home Internet Access", "type": "categorical", "options": ["yes", "no"], "default": "yes", "description": "Internet access at home"},
    {"name": "romantic", "label": "Romantic Relationship", "type": "categorical", "options": ["yes", "no"], "default": "no", "description": "In a romantic relationship"},
    {"name": "famrel", "label": "Family Relationship Quality", "type": "numeric", "min": 1, "max": 5, "step": 1, "default": 4, "description": "Quality of family relationships (1: very bad to 5: excellent)"},
    {"name": "freetime", "label": "Free Time After School", "type": "numeric", "min": 1, "max": 5, "step": 1, "default": 3, "description": "Free time after school (1: very low to 5: very high)"},
    {"name": "goout", "label": "Going Out With Friends", "type": "numeric", "min": 1, "max": 5, "step": 1, "default": 3, "description": "Going out frequency (1: very low to 5: very high)"},
    {"name": "Dalc", "label": "Workday Alcohol Consumption", "type": "numeric", "min": 1, "max": 5, "step": 1, "default": 1, "description": "Workday alcohol consumption (1: very low to 5: very high)"},
    {"name": "Walc", "label": "Weekend Alcohol Consumption", "type": "numeric", "min": 1, "max": 5, "step": 1, "default": 2, "description": "Weekend alcohol consumption (1: very low to 5: very high)"},
    {"name": "health", "label": "Current Health Status", "type": "numeric", "min": 1, "max": 5, "step": 1, "default": 3, "description": "Current health status (1: very bad to 5: very good)"},
    {"name": "absences", "label": "School Absences", "type": "numeric", "min": 0, "max": 93, "step": 1, "default": 4, "description": "Number of school absences (0 to 93)"},
]

GRADE_FEATURES = [
    {"name": "G1", "label": "First Period Grade (G1)", "type": "numeric", "min": 0, "max": 20, "step": 1, "default": 11, "description": "First period grade (0 to 20)"},
    {"name": "G2", "label": "Second Period Grade (G2)", "type": "numeric", "min": 0, "max": 20, "step": 1, "default": 11, "description": "Second period grade (0 to 20)"},
]
