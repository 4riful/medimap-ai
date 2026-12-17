"""FastAPI endpoints: validation, API key, missing model, health. The model is mocked out."""

import pytest
from fastapi.testclient import TestClient

import app as app_module
from src import inference

# Not used as a context manager, so the startup hook (which loads the real model) does not run
client = TestClient(app_module.app)
VALID = {"symptoms": "itching, skin rash, red patches"}


@pytest.fixture(autouse=True)
def open_api_and_fake_model(monkeypatch, fake_probs):
    monkeypatch.setattr(app_module, "CLASSIFIER_API_KEY", "")
    fake_probs({"Dermatology": 0.9, "ENT": 0.06, "Orthopedics": 0.04})


def test_classify_without_key_configured():
    response = client.post("/classify", json=VALID)
    assert response.status_code == 200
    body = response.json()
    assert body["department"] == "Dermatology"
    assert body["source"] == "model"


@pytest.mark.parametrize("symptoms", ["abc", "     abc    ", "x" * 1001])
def test_classify_rejects_bad_length(symptoms):
    assert client.post("/classify", json={"symptoms": symptoms}).status_code == 422


def test_classify_rejects_missing_field():
    assert client.post("/classify", json={}).status_code == 422


@pytest.mark.parametrize("headers", [{}, {"X-API-Key": "wrong"}])
def test_api_key_required_when_configured(monkeypatch, headers):
    monkeypatch.setattr(app_module, "CLASSIFIER_API_KEY", "test-key")
    assert client.post("/classify", json=VALID, headers=headers).status_code == 401


def test_api_key_accepted(monkeypatch):
    monkeypatch.setattr(app_module, "CLASSIFIER_API_KEY", "test-key")
    response = client.post("/classify", json=VALID, headers={"X-API-Key": "test-key"})
    assert response.status_code == 200


def test_classify_without_model_returns_503(no_model, monkeypatch):
    monkeypatch.setattr(inference, "predict_proba", lambda text: inference.load_model())
    response = client.post("/classify", json=VALID)
    assert response.status_code == 503
    assert "No trained model" in response.json()["detail"]


def test_health_ok(monkeypatch):
    monkeypatch.setattr(app_module, "model_info", lambda: {"departments": ["ENT"], "device": "cpu"})
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_health_without_model_returns_503(no_model):
    assert client.get("/health").status_code == 503


def test_root():
    assert client.get("/").status_code == 200
