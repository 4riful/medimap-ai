"""Shared test setup. Nothing here needs the trained model."""

import os
import sys

import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src import inference  # noqa: E402


@pytest.fixture
def fake_probs(monkeypatch):
    """Replace the model with fixed probabilities: fake_probs({"ENT": 0.8, ...})."""

    def install(probs):
        ranked = sorted(probs.items(), key=lambda pair: pair[1], reverse=True)
        monkeypatch.setattr(
            inference, "predict_proba",
            lambda text: [{"department": d, "confidence": p} for d, p in ranked],
        )

    return install


@pytest.fixture
def no_model(monkeypatch, tmp_path):
    """Point the loader at an empty folder so load_model() raises ModelNotReadyError."""
    monkeypatch.setattr(inference, "MODEL_DIR", tmp_path)
    monkeypatch.setattr(inference, "_state", {})
