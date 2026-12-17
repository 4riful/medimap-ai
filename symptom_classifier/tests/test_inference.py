"""The three-tier decision rule and the keyword fallback, with the model mocked out."""

import pytest

from src.fallback import fallback_classification
from src.inference import classify_symptom, classify_with_fallback


def test_high_confidence_returns_one_department(fake_probs):
    fake_probs({"Dermatology": 0.85, "ENT": 0.10, "Neurology": 0.05})
    result = classify_symptom("itching, skin rash")
    assert result["department"] == "Dermatology"
    assert result["fallback"] is False
    assert result["candidates"] is None
    assert len(result["top_predictions"]) == 3


def test_single_candidate_is_a_weak_guess(fake_probs):
    fake_probs({"Orthopedics": 0.45, "Neurology": 0.25, "ENT": 0.20, "Cardiology": 0.10})
    result = classify_symptom("I feel tired")
    assert result["department"] == "Orthopedics"
    assert result["confidence"] == 0.45
    assert result["fallback"] is True


def test_several_candidates(fake_probs):
    fake_probs({"Cardiology": 0.40, "Pulmonology": 0.35, "ENT": 0.25})
    result = classify_symptom("chest tightness, cough")
    assert result["department"] is None
    assert [c["department"] for c in result["candidates"]] == ["Cardiology", "Pulmonology"]
    assert result["fallback"] is True


def test_thresholds_are_parameters(fake_probs):
    fake_probs({"Cardiology": 0.60, "ENT": 0.40})
    assert classify_symptom("palpitations", high_conf_threshold=0.5)["fallback"] is False


def test_nothing_confident_uses_keywords(fake_probs):
    fake_probs({d: 0.2 for d in ["Dermatology", "ENT", "Neurology", "Cardiology", "Pulmonology"]})
    result = classify_with_fallback("terrible migraine since morning")
    assert result["source"] == "keywords"
    assert result["department"] == "Neurology"
    assert len(result["top_predictions"]) == 3


def test_confident_model_answer_is_marked_as_model(fake_probs):
    fake_probs({"ENT": 0.9, "Neurology": 0.1})
    assert classify_with_fallback("ear pain")["source"] == "model"


@pytest.mark.parametrize("text, department", [
    ("Itchy rash on my arm", "Dermatology"),
    ("chest pain when climbing stairs", "Cardiology"),
    ("broken bone in my wrist", "Orthopedics"),
    ("trouble breathing at night", "Pulmonology"),
    ("I feel unwell", "General Medicine"),
])
def test_keyword_rules(text, department):
    assert fallback_classification(text) == department
