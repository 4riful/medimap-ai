"""
evaluate.py
-----------
Evaluates a fine-tuned model and logs detailed metrics. Supports --config
to override MODEL_DIR / MAX_SEQ_LENGTH / etc., identical to train.py.
"""

import argparse
import json
import os
import sys
import logging
from typing import List, Dict

import pandas as pd
import torch
from sklearn.metrics import (
    accuracy_score,
    precision_recall_fscore_support,
    classification_report,
    confusion_matrix,
)
from torch.utils.data import DataLoader, TensorDataset
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from prettytable import PrettyTable

# -----------------------------------------------------------------------------
# CLI
# -----------------------------------------------------------------------------
parser = argparse.ArgumentParser(
    description="Evaluate a fine-tuned model on the held-out test set"
)
parser.add_argument("--config", help="Path to config JSON", default=None)
args = parser.parse_args()

# -----------------------------------------------------------------------------
# Load config
# -----------------------------------------------------------------------------
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from src import config as cfg  # noqa: E402

if args.config:
    with open(args.config) as fh:
        override = json.load(fh)
    for k, v in override.items():
        setattr(cfg, k, v)

PROCESSED_DATA_DIR = cfg.PROCESSED_DATA_DIR
MODEL_DIR          = cfg.MODEL_DIR
MAX_SEQ_LENGTH     = cfg.MAX_SEQ_LENGTH

# -----------------------------------------------------------------------------
# Logging
# -----------------------------------------------------------------------------
logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger(__name__)

# -----------------------------------------------------------------------------
# Table helpers
# -----------------------------------------------------------------------------
def _table(headers: List[str], rows: List[List]) -> str:
    pt = PrettyTable()
    pt.field_names = headers
    for r in rows:
        pt.add_row(r)
    return pt.get_string()

def _log_table(title: str, headers: List[str], rows: List[List]):
    logger.info(f"\n=== {title} ===\n{_table(headers, rows)}\n")

# -----------------------------------------------------------------------------
# Load mapping
# -----------------------------------------------------------------------------
def _load_mapping() -> Dict[int, str]:
    path = os.path.join(PROCESSED_DATA_DIR, "label_mapping.json")
    if os.path.exists(path):
        with open(path) as fh:
            return {int(k): v for k, v in json.load(fh).items()}
    logger.warning("label_mapping.json not found; defaulting to integer labels.")
    return {}

# -----------------------------------------------------------------------------
# Data loader
# -----------------------------------------------------------------------------
def _loader(texts: List[str], tokenizer, batch_size: int = 32):
    enc = tokenizer(
        texts,
        truncation=True,
        padding=True,
        max_length=MAX_SEQ_LENGTH,
        return_tensors="pt",
    )
    ds = TensorDataset(enc["input_ids"], enc["attention_mask"])
    return DataLoader(ds, batch_size=batch_size)

# -----------------------------------------------------------------------------
# Main
# -----------------------------------------------------------------------------
def main():
    test_csv = os.path.join(PROCESSED_DATA_DIR, "test.csv")
    if not os.path.exists(test_csv):
        logger.error("Test CSV not found")
        sys.exit(1)

    df = pd.read_csv(test_csv)
    logger.info(f"Loaded {len(df)} test rows.")

    # Try loading tokenizer from MODEL_DIR; if missing, fall back to TOKENIZER_NAME
    tok_path = MODEL_DIR if os.path.exists(os.path.join(MODEL_DIR, "tokenizer_config.json")) \
               else cfg.TOKENIZER_NAME
    tokenizer = AutoTokenizer.from_pretrained(tok_path)
    model     = AutoModelForSequenceClassification.from_pretrained(MODEL_DIR).eval()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    model.to(device)

    preds = []
    loader = _loader(df.symptoms.tolist(), tokenizer)
    with torch.no_grad():
        for ids, mask in loader:
            logits = model(ids.to(device), attention_mask=mask.to(device)).logits
            preds.extend(torch.argmax(logits, dim=1).cpu().tolist())

    y_true = df.label.tolist()
    acc    = accuracy_score(y_true, preds)
    _log_table("Overall Accuracy", ["Metric", "Value"], [["Accuracy", f"{acc:.4f}"]])

    id2lbl = _load_mapping()
    true_named = [id2lbl.get(i, str(i)) for i in y_true]
    pred_named = [id2lbl.get(i, str(i)) for i in preds]
    labels_ord = sorted(set(true_named + pred_named))

    prec, rec, f1, _ = precision_recall_fscore_support(
        true_named, pred_named, labels=labels_ord, zero_division=0
    )
    cls_rows = [[c, f"{p:.2f}", f"{r:.2f}", f"{f:.2f}"]
                for c, p, r, f in zip(labels_ord, prec, rec, f1)]
    _log_table("Per-Class Metrics", ["Class", "Prec", "Rec", "F1"], cls_rows)

    cm = confusion_matrix(true_named, pred_named, labels=labels_ord)
    cm_rows = [[lbl] + row for lbl, row in zip(labels_ord, cm.tolist())]
    _log_table("Confusion Matrix", ["True\\Pred"] + labels_ord, cm_rows)

    out = os.path.join(MODEL_DIR, "evaluation_metrics.txt")
    with open(out, "w") as fh:
        fh.write(f"Accuracy: {acc:.4f}\n\n")
        fh.write(classification_report(true_named, pred_named,
                                      labels=labels_ord, zero_division=0))
        fh.write("\n\nConfusion Matrix:\n")
        fh.write(pd.DataFrame(cm, index=labels_ord, columns=labels_ord).to_string())
    logger.info(f"Metrics saved to {out}")

if __name__ == "__main__":
    main()
