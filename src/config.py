"""
config.py
---------
Central configuration for the Symptom Classifier Project.
Supports both environment variables and hardcoded defaults.
"""

import os
from pathlib import Path
from typing import List

# Load environment variables
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# === Base Paths ===
BASE_DIR = Path(__file__).parent.parent
RAW_DATA_DIR = Path(os.getenv("RAW_DATA_DIR", BASE_DIR / "data" / "raw"))
PROCESSED_DATA_DIR = Path(os.getenv("PROCESSED_DATA_DIR", BASE_DIR / "data" / "processed"))
MODEL_DIR = Path(os.getenv("MODEL_DIR", BASE_DIR / "models" / "clinicalbert_finetuned"))
LOG_DIR = Path(os.getenv("LOG_DIR", BASE_DIR / "logs"))

# Create directories if they don't exist
for directory in [RAW_DATA_DIR, PROCESSED_DATA_DIR, MODEL_DIR, LOG_DIR]:
    directory.mkdir(parents=True, exist_ok=True)

# === Model & Tokenizer ===
MODEL_NAME: str = os.getenv("MODEL_NAME", "emilyalsentzer/Bio_ClinicalBERT")
TOKENIZER_NAME: str = os.getenv("TOKENIZER_NAME", MODEL_NAME)

# === Training Hyperparameters ===
NUM_EPOCHS: int = int(os.getenv("NUM_EPOCHS", 50))
BATCH_SIZE: int = int(os.getenv("BATCH_SIZE", 8))
LEARNING_RATE: float = float(os.getenv("LEARNING_RATE", 2e-5))
MAX_SEQ_LENGTH: int = int(os.getenv("MAX_SEQ_LENGTH", 128))
SAVE_TOTAL_LIMIT: int = int(os.getenv("SAVE_TOTAL_LIMIT", 1))
WARMUP_STEPS: int = int(os.getenv("WARMUP_STEPS", 100))
WEIGHT_DECAY: float = float(os.getenv("WEIGHT_DECAY", 0.01))

# === Checkpoint Configs ===
SAVE_STRATEGY: str = os.getenv("SAVE_STRATEGY", "epoch")
EVALUATION_STRATEGY: str = os.getenv("EVALUATION_STRATEGY", "epoch")
LOAD_BEST_MODEL_AT_END: bool = os.getenv("LOAD_BEST_MODEL_AT_END", "true").lower() == "true"
EARLY_STOPPING_PATIENCE: int = int(os.getenv("EARLY_STOPPING_PATIENCE", 3))

# === Inference Thresholds ===
HIGH_CONFIDENCE_THRESHOLD: float = float(os.getenv("HIGH_CONFIDENCE_THRESHOLD", 0.7))
LOW_CONFIDENCE_THRESHOLD: float = float(os.getenv("LOW_CONFIDENCE_THRESHOLD", 0.3))

# === Department Labels ===
DEPARTMENT_LABELS: List[str] = [
    "Cardiology",
    "Dermatology",
    "ENT",
    "Endocrinology",
    "Gastroenterology",
    "General Medicine",
    "Neurology",
    "Orthopedics",
    "Pediatrics",
    "Pulmonology",
    "Radiology",
    "Hematology",
]

# === API Configuration ===
API_HOST: str = os.getenv("API_HOST", "0.0.0.0")
API_PORT: int = int(os.getenv("API_PORT", 8000))
API_DEBUG: bool = os.getenv("API_DEBUG", "false").lower() == "true"
MAX_SYMPTOM_LENGTH: int = int(os.getenv("MAX_SYMPTOM_LENGTH", 1000))
MIN_SYMPTOM_LENGTH: int = int(os.getenv("MIN_SYMPTOM_LENGTH", 5))
API_RATE_LIMIT: int = int(os.getenv("API_RATE_LIMIT", 100))  # requests per minute

# === Logging ===
LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")
LOG_FORMAT: str = "%(asctime)s [%(name)s] [%(levelname)s] %(message)s"

# === Validation ===
def validate_config() -> None:
    """Validate critical configuration values."""
    if NUM_EPOCHS <= 0:
        raise ValueError("NUM_EPOCHS must be positive")
    if BATCH_SIZE <= 0:
        raise ValueError("BATCH_SIZE must be positive")
    if LEARNING_RATE <= 0:
        raise ValueError("LEARNING_RATE must be positive")
    if not (0 < HIGH_CONFIDENCE_THRESHOLD <= 1):
        raise ValueError("HIGH_CONFIDENCE_THRESHOLD must be between 0 and 1")
    if not (0 < LOW_CONFIDENCE_THRESHOLD <= 1):
        raise ValueError("LOW_CONFIDENCE_THRESHOLD must be between 0 and 1")
    if LOW_CONFIDENCE_THRESHOLD > HIGH_CONFIDENCE_THRESHOLD:
        raise ValueError("LOW_CONFIDENCE_THRESHOLD must be <= HIGH_CONFIDENCE_THRESHOLD")
    if MAX_SYMPTOM_LENGTH <= MIN_SYMPTOM_LENGTH:
        raise ValueError("MAX_SYMPTOM_LENGTH must be > MIN_SYMPTOM_LENGTH")

validate_config()
