# train.py
"""
Fine-tunes a Transformer backbone for symptom-to-department classification
and saves per-epoch validation curves as
    <run_name>_eval_loss.png
    <run_name>_eval_f1.png
inside <MODEL_DIR>/plots/.

Run:
    python src/train.py --config configs/bert_base.json
"""

# --------------------------------------------------------------------------- #
# Imports                                                                     #
# --------------------------------------------------------------------------- #
import argparse
import json
import os
import sys
import warnings
import logging
from datetime import datetime

import pandas as pd
import torch
import matplotlib.pyplot as plt
from torch.utils.data import Dataset
from transformers import (
    set_seed,
    AutoTokenizer,
    AutoModelForSequenceClassification,
    TrainingArguments,
    Trainer,
    DataCollatorWithPadding,
    TrainerCallback,
)
from sklearn.metrics import accuracy_score, precision_recall_fscore_support

# --------------------------------------------------------------------------- #
# CLI                                                                         #
# --------------------------------------------------------------------------- #
parser = argparse.ArgumentParser(
    description="Train a BERT-family model for symptom classification"
)
parser.add_argument(
    "--config",
    help="Path to JSON overriding src.config (MODEL_NAME, MODEL_DIR, etc.)",
    default=None,
)
args = parser.parse_args()

# --------------------------------------------------------------------------- #
# Config loading / overrides                                                  #
# --------------------------------------------------------------------------- #
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from src import config as cfg  # noqa: E402

if args.config:
    with open(args.config) as fh:
        user_cfg = json.load(fh)
    for k, v in user_cfg.items():
        setattr(cfg, k, v)

# Unpack for readability
(
    PROCESSED_DATA_DIR,
    MODEL_DIR,
    MODEL_NAME,
    TOKENIZER_NAME,
    NUM_EPOCHS,
    BATCH_SIZE,
    LEARNING_RATE,
    MAX_SEQ_LENGTH,
    SAVE_TOTAL_LIMIT,
    LOAD_BEST_MODEL_AT_END,
) = (
    cfg.PROCESSED_DATA_DIR,
    cfg.MODEL_DIR,
    cfg.MODEL_NAME,
    cfg.TOKENIZER_NAME,
    cfg.NUM_EPOCHS,
    cfg.BATCH_SIZE,
    cfg.LEARNING_RATE,
    cfg.MAX_SEQ_LENGTH,
    cfg.SAVE_TOTAL_LIMIT,
    cfg.LOAD_BEST_MODEL_AT_END,
)

RUN_NAME = os.path.basename(MODEL_DIR)  # e.g. clinicalbert_finetuned

# --------------------------------------------------------------------------- #
# Logging                                                                     #
# --------------------------------------------------------------------------- #
log_path = os.path.join(MODEL_DIR, "logs", "training.log")
os.makedirs(os.path.dirname(log_path), exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler(sys.stdout), logging.FileHandler(log_path)],
)
logger = logging.getLogger(__name__)

# --------------------------------------------------------------------------- #
# Reproducibility                                                             #
# --------------------------------------------------------------------------- #
set_seed(42)

# --------------------------------------------------------------------------- #
# Dataset wrapper                                                             #
# --------------------------------------------------------------------------- #
class SymptomDataset(Dataset):
    def __init__(self, texts, labels, tokenizer, max_len):
        self.texts = texts
        self.labels = labels
        self.tok = tokenizer
        self.max_len = max_len

    def __len__(self):
        return len(self.texts)

    def __getitem__(self, idx):
        enc = self.tok(
            self.texts[idx],
            truncation=True,
            max_length=self.max_len,
            return_tensors="pt",
        )
        enc = {k: v.squeeze(0) for k, v in enc.items()}
        enc["labels"] = torch.tensor(self.labels[idx], dtype=torch.long)
        return enc

# --------------------------------------------------------------------------- #
# Metric computation                                                          #
# --------------------------------------------------------------------------- #
def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = logits.argmax(axis=-1)
    acc = accuracy_score(labels, preds)
    prec, rec, f1, _ = precision_recall_fscore_support(
        labels, preds, average="weighted", zero_division=0
    )
    return {"accuracy": acc, "precision": prec, "recall": rec, "f1": f1}

# --------------------------------------------------------------------------- #
# History callback for plotting                                               #
# --------------------------------------------------------------------------- #
class HistoryCallback(TrainerCallback):
    def __init__(self):
        self.rows = []

    def on_evaluate(self, args, state, control, metrics, **unused):
        row = {"epoch": int(state.epoch)}
        for k, v in metrics.items():
            if k.startswith("eval_"):
                row[k] = v
        self.rows.append(row)

# --------------------------------------------------------------------------- #
# Plot helper                                                                 #
# --------------------------------------------------------------------------- #
def save_curve(df, metric_key, out_png):
    plt.figure(figsize=(6, 4))
    plt.plot(df["epoch"], df[metric_key], marker="o")
    plt.xlabel("Epoch")
    pretty = metric_key.replace("eval_", "").upper()
    plt.ylabel(pretty)
    plt.title(f"{pretty} across epochs")
    plt.grid(alpha=0.3)
    plt.tight_layout()
    plt.savefig(out_png, dpi=300)
    plt.close()

# --------------------------------------------------------------------------- #
# Training loop                                                               #
# --------------------------------------------------------------------------- #
def main():
    logger.info("=== Starting training ===")
    train_df = pd.read_csv(os.path.join(PROCESSED_DATA_DIR, "train.csv"))
    val_df   = pd.read_csv(os.path.join(PROCESSED_DATA_DIR, "val.csv"))
    logger.info("Loaded %d train / %d val samples.", len(train_df), len(val_df))

    tok = AutoTokenizer.from_pretrained(TOKENIZER_NAME)
    train_ds = SymptomDataset(train_df.symptoms.tolist(), train_df.label.tolist(),
                              tok, MAX_SEQ_LENGTH)
    val_ds   = SymptomDataset(val_df.symptoms.tolist(),   val_df.label.tolist(),
                              tok, MAX_SEQ_LENGTH)

    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME, num_labels=train_df.label.nunique()
    )

    args = TrainingArguments(
        output_dir=MODEL_DIR,
        num_train_epochs=NUM_EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        learning_rate=LEARNING_RATE,
        save_total_limit=SAVE_TOTAL_LIMIT,
        save_strategy="epoch",
        evaluation_strategy="epoch",
        load_best_model_at_end=LOAD_BEST_MODEL_AT_END,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        logging_dir=os.path.join(MODEL_DIR, "logs"),
        fp16=torch.cuda.is_available(),
        logging_steps=50,
    )

    hist_cb = HistoryCallback()

    trainer = Trainer(
        model=model,
        args=args,
        train_dataset=train_ds,
        eval_dataset=val_ds,
        data_collator=DataCollatorWithPadding(tok),
        compute_metrics=compute_metrics,
        callbacks=[hist_cb],
    )

    t0 = datetime.now()
    trainer.train()
    trainer.save_model(MODEL_DIR)
    tok.save_pretrained(MODEL_DIR)
    logger.info("Training finished in %s", datetime.now() - t0)

    # ---------------- Save curves ----------------------------------------- #
    if hist_cb.rows:
        curves_dir = os.path.join(MODEL_DIR, "plots")
        os.makedirs(curves_dir, exist_ok=True)
        df = pd.DataFrame(hist_cb.rows).sort_values("epoch")
        df.to_csv(os.path.join(curves_dir, "history.csv"), index=False)

        if "eval_loss" in df.columns:
            save_curve(df, "eval_loss",
                       os.path.join(curves_dir, f"{RUN_NAME}_eval_loss.png"))
        if "eval_f1" in df.columns:
            save_curve(df, "eval_f1",
                       os.path.join(curves_dir, f"{RUN_NAME}_eval_f1.png"))
        logger.info("Validation curves saved under %s", curves_dir)
    else:
        logger.warning("No evaluation metrics captured; plots skipped.")

# --------------------------------------------------------------------------- #
if __name__ == "__main__":
    warnings.filterwarnings("ignore", category=UserWarning, module="torch")
    main()
