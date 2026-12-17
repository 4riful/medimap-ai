"""
evaluate.py
-----------
Scores the fine-tuned ClinicalBERT model on the held-out test set and writes accuracy,
the per-department classification report and the confusion matrix to
models/clinicalbert_finetuned/evaluation_metrics.txt.

Run:  python src/evaluate.py
"""

import json
import logging
import os
import sys

import pandas as pd
import torch
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from torch.utils.data import DataLoader, TensorDataset
from transformers import AutoModelForSequenceClassification, AutoTokenizer

# Put the project root FIRST on the path, so our `src` package wins over any other installed `src`
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from src.config import MAX_SEQ_LENGTH, MODEL_DIR, PROCESSED_DATA_DIR  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

OUTPUT_PATH = MODEL_DIR / "evaluation_metrics.txt"


def predict(texts, tokenizer, model, device, batch_size=32):
    """Predicted label ids for a list of texts."""
    inputs = tokenizer(texts, truncation=True, padding=True, max_length=MAX_SEQ_LENGTH, return_tensors="pt")
    loader = DataLoader(TensorDataset(inputs["input_ids"], inputs["attention_mask"]), batch_size=batch_size)
    preds = []
    with torch.no_grad():
        for input_ids, attention_mask in loader:
            logits = model(input_ids=input_ids.to(device), attention_mask=attention_mask.to(device)).logits
            preds.extend(logits.argmax(dim=1).cpu().tolist())
    return preds


def main():
    test_path = PROCESSED_DATA_DIR / "test.csv"
    mapping_path = PROCESSED_DATA_DIR / "label_mapping.json"
    if not test_path.exists() or not mapping_path.exists():
        logger.error("No processed test set or label mapping. Run src/data_preprocessing.py first.")
        sys.exit(1)

    test_df = pd.read_csv(test_path)
    with open(mapping_path) as f:
        label_mapping = {int(k): v for k, v in json.load(f).items()}
    logger.info(f"Loaded {len(test_df)} test samples.")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    tokenizer = AutoTokenizer.from_pretrained(MODEL_DIR)
    model = AutoModelForSequenceClassification.from_pretrained(MODEL_DIR).to(device).eval()
    logger.info(f"Evaluating on device: {device}")

    preds = predict(test_df["symptoms"].tolist(), tokenizer, model, device)
    labels = test_df["label"].tolist()
    accuracy = accuracy_score(labels, preds)

    departments = [label_mapping[i] for i in sorted(label_mapping)]
    y_true = [label_mapping[i] for i in labels]
    y_pred = [label_mapping.get(i, "Unknown") for i in preds]
    report = classification_report(y_true, y_pred, labels=departments, zero_division=0)
    cm = confusion_matrix(y_true, y_pred, labels=departments)

    logger.info(f"Accuracy on test set: {accuracy:.4f}")
    logger.info("Classification Report:\n" + report)
    logger.info(f"Confusion Matrix:\n{cm}")

    with open(OUTPUT_PATH, "w") as f:
        f.write(f"Accuracy: {accuracy:.4f}\n")
        f.write("Classification Report:\n" + report + "\n")
        f.write("Confusion Matrix:\n" + str(cm) + "\n")
    logger.info(f"Saved evaluation results to: {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
