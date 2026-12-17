"""
config.py
---------
Central configuration for the MediMap AI symptom classifier. Every value can be overridden
with an environment variable or a .env file (see .env.example).
"""

import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# === Paths ===
BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DATA_DIR = Path(os.getenv("RAW_DATA_DIR", BASE_DIR / "data" / "raw"))
PROCESSED_DATA_DIR = Path(os.getenv("PROCESSED_DATA_DIR", BASE_DIR / "data" / "processed"))
MODEL_DIR = Path(os.getenv("MODEL_DIR", BASE_DIR / "models" / "clinicalbert_finetuned"))

for directory in (RAW_DATA_DIR, PROCESSED_DATA_DIR, MODEL_DIR):
    directory.mkdir(parents=True, exist_ok=True)

# === Branding ===
APP_NAME: str = os.getenv("APP_NAME", "MediMap AI")

# === Model and tokenizer ===
MODEL_NAME: str = os.getenv("MODEL_NAME", "emilyalsentzer/Bio_ClinicalBERT")
TOKENIZER_NAME: str = os.getenv("TOKENIZER_NAME", MODEL_NAME)

# === Training ===
NUM_EPOCHS: int = int(os.getenv("NUM_EPOCHS", 50))
BATCH_SIZE: int = int(os.getenv("BATCH_SIZE", 8))
LEARNING_RATE: float = float(os.getenv("LEARNING_RATE", 2e-5))
MAX_SEQ_LENGTH: int = int(os.getenv("MAX_SEQ_LENGTH", 128))
SAVE_TOTAL_LIMIT: int = int(os.getenv("SAVE_TOTAL_LIMIT", 1))
LOAD_BEST_MODEL_AT_END: bool = os.getenv("LOAD_BEST_MODEL_AT_END", "true").lower() == "true"
# Stop when validation loss has not improved for this many epochs in a row (0 = off)
EARLY_STOPPING_PATIENCE: int = int(os.getenv("EARLY_STOPPING_PATIENCE", 3))

# === Inference thresholds (see src/inference.py) ===
HIGH_CONFIDENCE_THRESHOLD: float = float(os.getenv("HIGH_CONFIDENCE_THRESHOLD", 0.7))
LOW_CONFIDENCE_THRESHOLD: float = float(os.getenv("LOW_CONFIDENCE_THRESHOLD", 0.3))

# === API ===
MAX_SYMPTOM_LENGTH: int = int(os.getenv("MAX_SYMPTOM_LENGTH", 1000))
MIN_SYMPTOM_LENGTH: int = int(os.getenv("MIN_SYMPTOM_LENGTH", 5))
# Shared secret for POST /classify. Empty = no key needed (fine on localhost).
# Set it whenever the API is reachable from the internet (e.g. through a Cloudflare tunnel for Botpress);
# callers then send it in the X-API-Key header.
CLASSIFIER_API_KEY: str = os.getenv("CLASSIFIER_API_KEY", "")


def validate_config() -> None:
    """Fail fast on values that would make training or inference meaningless."""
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
