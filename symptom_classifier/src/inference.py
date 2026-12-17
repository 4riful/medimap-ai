"""
inference.py
------------
Turns symptom text into a department suggestion with the fine-tuned ClinicalBERT model.

The decision rule has three tiers, set by HIGH_CONFIDENCE_THRESHOLD and LOW_CONFIDENCE_THRESHOLD
in src/config.py (0.7 and 0.3 by default):

1. Top probability >= high threshold  -> one department, fallback=False.
2. Otherwise, departments >= low threshold become candidates:
   - exactly one  -> that department, flagged fallback=True (a weak guess);
   - several      -> the candidate list, department=None.
3. Nothing reaches the low threshold -> keyword rules in src/fallback.py (source="keywords").

The model is loaded once, on first use (or when load_model() is called at API startup), so importing
this module never fails just because no model has been trained yet.
"""

import json
import os
import sys
import threading

import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

# Put the project root FIRST on the path, so our `src` package wins over any other installed `src`
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.config import (  # noqa: E402
    HIGH_CONFIDENCE_THRESHOLD,
    LOW_CONFIDENCE_THRESHOLD,
    MAX_SEQ_LENGTH,
    MODEL_DIR,
    MODEL_NAME,
    PROCESSED_DATA_DIR,
)
from src.fallback import fallback_classification  # noqa: E402

LABEL_MAP_PATH = PROCESSED_DATA_DIR / "label_mapping.json"
TOP_K = 3  # how many ranked departments every response includes

_lock = threading.Lock()
_state = {}  # model, tokenizer, labels, device once loaded


class ModelNotReadyError(RuntimeError):
    """Raised when there is no trained model or label mapping to load."""


def load_model() -> dict:
    """Load the model, tokenizer and label mapping once and return them."""
    if _state:
        return _state
    with _lock:
        if _state:
            return _state
        if not (MODEL_DIR / "config.json").exists():
            raise ModelNotReadyError(
                f"No trained model in {MODEL_DIR}. Run src/data_preprocessing.py and src/train.py first."
            )
        if not LABEL_MAP_PATH.exists():
            raise ModelNotReadyError(
                f"No label mapping at {LABEL_MAP_PATH}. Run src/data_preprocessing.py first."
            )

        with open(LABEL_MAP_PATH, "r") as f:
            labels = {int(k): v for k, v in json.load(f).items()}

        device = "cuda" if torch.cuda.is_available() else "cpu"
        model = AutoModelForSequenceClassification.from_pretrained(MODEL_DIR)
        model.to(device)
        model.eval()

        if model.config.num_labels != len(labels):
            raise ModelNotReadyError(
                f"The model has {model.config.num_labels} outputs but the label mapping has "
                f"{len(labels)} departments. Re-run preprocessing and training together."
            )

        _state.update(
            model=model,
            tokenizer=AutoTokenizer.from_pretrained(MODEL_DIR),
            labels=labels,
            device=device,
        )
        return _state


def model_info() -> dict:
    """What the API reports about the loaded model (used by /health)."""
    state = load_model()
    return {
        "base_model": MODEL_NAME,  # the pretrained model the classifier was fine-tuned from
        "departments": [state["labels"][i] for i in sorted(state["labels"])],
        "device": state["device"],
        "thresholds": {"high": HIGH_CONFIDENCE_THRESHOLD, "low": LOW_CONFIDENCE_THRESHOLD},
    }


def predict_proba(text: str) -> list:
    """Probability for every department, ranked from most to least likely."""
    state = load_model()
    inputs = state["tokenizer"](
        text,
        return_tensors="pt",
        truncation=True,
        max_length=MAX_SEQ_LENGTH,
    )
    inputs = {k: v.to(state["device"]) for k, v in inputs.items()}
    with torch.no_grad():
        probs = torch.softmax(state["model"](**inputs).logits, dim=-1).squeeze(0).tolist()
    ranked = sorted(enumerate(probs), key=lambda pair: pair[1], reverse=True)
    return [{"department": state["labels"][i], "confidence": float(p)} for i, p in ranked]


def classify_symptom(
    text: str,
    high_conf_threshold: float = HIGH_CONFIDENCE_THRESHOLD,
    low_conf_threshold: float = LOW_CONFIDENCE_THRESHOLD,
) -> dict:
    """
    Apply the three-tier rule (see module docstring) to the model's probabilities.

    Returns a dict with:
        - "department": str or None
        - "confidence": float
        - "candidates": list of {"department", "confidence"} or None
        - "fallback": bool (True when the model is not confident)
        - "message": str (only when fallback is True)
        - "top_predictions": the TOP_K most likely departments, always present
    """
    ranked = predict_proba(text)
    top = ranked[0]
    result = {"top_predictions": ranked[:TOP_K]}

    # CASE 1: single high-confidence department
    if top["confidence"] >= high_conf_threshold:
        return {**result, "department": top["department"], "confidence": top["confidence"],
                "candidates": None, "fallback": False}

    # CASE 2: candidates above the low threshold
    candidates = [p for p in ranked if p["confidence"] >= low_conf_threshold]
    if len(candidates) == 1:
        return {**result, "department": top["department"], "confidence": top["confidence"],
                "candidates": None, "fallback": True,
                "message": f"Department is below high confidence threshold ({high_conf_threshold})."}
    if len(candidates) > 1:
        return {**result, "department": None, "confidence": 0.0, "candidates": candidates,
                "fallback": True,
                "message": "Multiple potential departments found. Further evaluation suggested."}

    # CASE 3: nothing reaches the low threshold
    return {**result, "department": None, "confidence": 0.0, "candidates": None, "fallback": True,
            "message": "Model confidence too low for any department."}


def classify_with_fallback(text: str) -> dict:
    """
    classify_symptom plus the keyword fallback, used only when the model returns neither a
    department nor any candidates.

    Adds 'source': "model" or "keywords".
    """
    result = classify_symptom(text)
    result["source"] = "model"

    if result["department"] is None and not result["candidates"]:
        result["department"] = fallback_classification(text)
        result["confidence"] = 0.0
        result["source"] = "keywords"
        result["message"] = (
            "Falling back to naive keyword-based inference. "
            "Please note this is not a definitive medical diagnosis."
        )

    return result
