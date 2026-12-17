"""
inference.py
------------
Real-time symptom classification.

Functions
---------
classify_symptom(text, high_conf_threshold=0.7, low_conf_threshold=0.3)
    Return structured prediction with confidences.

classify_with_fallback(text)
    Wraps `classify_symptom`; invokes naive fallback when needed.
"""

import os
import sys
import json
from pathlib import Path
from typing import Dict, List, Optional

import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification

# --------------------------------------------------------------------------- #
# Project imports
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from src.config import MODEL_DIR, MAX_SEQ_LENGTH  # pylint: disable=wrong-import-position
from src.fallback import fallback_classification  # pylint: disable=wrong-import-position

# --------------------------------------------------------------------------- #
# Resolve paths
BASE_DIR = Path(__file__).resolve().parents[1]            # project root
LABEL_MAP_PATH = BASE_DIR / "data" / "processed" / "label_mapping.json"

# --------------------------------------------------------------------------- #
# Load label mapping
with open(LABEL_MAP_PATH, "r") as fh:
    _label_mapping: Dict[int, str] = {int(k): v for k, v in json.load(fh).items()}

# --------------------------------------------------------------------------- #
# Lazy-loading singleton model to avoid GPU re-allocation per import
_device = "cuda" if torch.cuda.is_available() else "cpu"
_model: Optional[AutoModelForSequenceClassification] = None
_tokenizer: Optional[AutoTokenizer] = None


def _load_model():
    global _model, _tokenizer  # noqa: PLW0603
    if _model is None:
        _tokenizer = AutoTokenizer.from_pretrained(MODEL_DIR)
        _model = AutoModelForSequenceClassification.from_pretrained(MODEL_DIR)
        _model.to(_device)
        _model.eval()
    return _model, _tokenizer


# --------------------------------------------------------------------------- #
# Core inference
def classify_symptom(
    text: str,
    high_conf_threshold: float = 0.7,
    low_conf_threshold: float = 0.3,
) -> Dict:
    """
    Parameters
    ----------
    text : str
        Symptom description.
    high_conf_threshold : float
        Confidence above which we trust a single prediction.
    low_conf_threshold : float
        Confidence above which we collect candidates.

    Returns
    -------
    dict
        See docstring in source code for keys.
    """
    model, tokenizer = _load_model()

    # Tokenisation (dynamic padding)
    inputs = tokenizer(
        text,
        return_tensors="pt",
        truncation=True,
        padding=True,
        max_length=MAX_SEQ_LENGTH,
    )
    inputs = {k: v.to(_device) for k, v in inputs.items()}

    with torch.no_grad():
        logits = model(**inputs).logits
        probs = torch.softmax(logits, dim=1).squeeze()

    probs_list: List[float] = probs.tolist()
    max_conf: float = max(probs_list)
    max_idx: int = probs_list.index(max_conf)

    # ---- CASE 1: high confidence ----------------------------------------- #
    if max_conf >= high_conf_threshold:
        return {
            "department": _label_mapping[max_idx],
            "confidence": float(max_conf),
            "candidates": None,
            "fallback": False,
        }

    # ---- CASE 2: some low-confidence candidates -------------------------- #
    candidates = [
        {"department": _label_mapping[i], "confidence": float(p)}
        for i, p in enumerate(probs_list)
        if p >= low_conf_threshold
    ]

    if not candidates:  # ---- CASE 3: no viable labels -------------------- #
        return {
            "department": None,
            "confidence": float(max_conf),
            "candidates": None,
            "fallback": True,
            "message": "Model confidence too low for any department.",
        }

    if len(candidates) == 1:
        c = candidates[0]
        return {
            "department": c["department"],
            "confidence": c["confidence"],
            "candidates": None,
            "fallback": True,
            "message": (
                f"Department is below high-confidence threshold ({high_conf_threshold})."
            ),
        }

    # Multiple plausible departments
    return {
        "department": None,
        "confidence": float(max_conf),
        "candidates": candidates,
        "fallback": True,
        "message": "Multiple potential departments found; further evaluation suggested.",
    }


# --------------------------------------------------------------------------- #
# Wrapper with naive fallback
def classify_with_fallback(text: str) -> Dict:
    """
    First call `classify_symptom`. If the model is uncertain and cannot produce
    a single confident label, fallback to keyword rules.

    Returns
    -------
    dict
        Same schema as `classify_symptom`, but `department` is always filled.
    """
    result = classify_symptom(text)

    if result.get("fallback") and result["department"] is None:
        result["department"] = fallback_classification(text)
        result["confidence"] = result.get("confidence", 0.0)
        result["candidates"] = None
        result[
            "message"
        ] = (
            "Falling back to naive keyword-based inference. "
            "This is not a definitive medical diagnosis."
        )

    return result
