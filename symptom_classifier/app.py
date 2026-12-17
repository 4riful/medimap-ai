"""
app.py
------
FastAPI service that serves the fine-tuned ClinicalBERT symptom classifier.

Endpoints:
  POST /classify   {"symptoms": "..."} -> department suggestion (see src/inference.py for the rules)
  GET  /health     whether the model is loaded, and which departments and thresholds it uses
  GET  /           welcome message

If CLASSIFIER_API_KEY is set, POST /classify requires the header  X-API-Key: <key>.

Run from the project root:  uvicorn app:app --port 8000
"""

import logging
import os
import secrets
import sys
from contextlib import asynccontextmanager

# Put the project root FIRST on the path, so our `src` package wins over any other installed `src`
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import Depends, FastAPI, Header, HTTPException  # noqa: E402
from pydantic import BaseModel, Field, field_validator  # noqa: E402

from src.config import (  # noqa: E402
    APP_NAME,
    CLASSIFIER_API_KEY,
    MAX_SYMPTOM_LENGTH,
    MIN_SYMPTOM_LENGTH,
)
from src.inference import ModelNotReadyError, classify_with_fallback, load_model, model_info  # noqa: E402

logger = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Load the model once at startup so the first request isn't slow. If there is no trained model
    # yet, keep serving: /health explains what is missing and /classify answers 503.
    try:
        load_model()
        logger.info("Classifier model loaded.")
    except ModelNotReadyError as error:
        logger.warning("Classifier model not loaded: %s", error)
    yield


app = FastAPI(title=f"{APP_NAME} Symptom Classifier", lifespan=lifespan)


def require_api_key(x_api_key: str = Header(default="", description="Required when CLASSIFIER_API_KEY is set")):
    """Reject the request unless it carries the configured key (no-op when no key is configured)."""
    if CLASSIFIER_API_KEY and not secrets.compare_digest(x_api_key, CLASSIFIER_API_KEY):
        raise HTTPException(status_code=401, detail="Missing or invalid X-API-Key header.")


class SymptomInput(BaseModel):
    symptoms: str = Field(
        ...,
        min_length=MIN_SYMPTOM_LENGTH,
        max_length=MAX_SYMPTOM_LENGTH,
        description="Symptoms in free text or as a comma-separated list.",
        examples=["itching, skin rash, red patches"],
    )

    @field_validator("symptoms")
    @classmethod
    def strip_and_check(cls, value: str) -> str:
        value = " ".join(value.split())
        if len(value) < MIN_SYMPTOM_LENGTH:
            raise ValueError(f"Describe the symptoms in at least {MIN_SYMPTOM_LENGTH} characters.")
        return value


@app.post("/classify", dependencies=[Depends(require_api_key)])
def classify(input_data: SymptomInput):
    """
    Suggest a department for the given symptoms.

    Example request:  {"symptoms": "I have fever, chills, and body aches."}

    The response has `department` (or `candidates` when several departments are plausible),
    `confidence`, `fallback` (True when the model is unsure), `source` ("model" or "keywords"),
    `top_predictions` (the three most likely departments) and, when unsure, a `message`.
    """
    try:
        return classify_with_fallback(input_data.symptoms)
    except ModelNotReadyError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error


@app.get("/health")
def health():
    try:
        return {"status": "ok", **model_info()}
    except ModelNotReadyError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error


@app.get("/")
def root():
    return {"message": f"Welcome to the {APP_NAME} Symptom Classifier API!"}
