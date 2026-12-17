"""
train.py
--------
Fine-tunes Bio_ClinicalBERT to classify symptom text into hospital departments with the
Hugging Face Trainer. Validation loss is checked every epoch; training stops early when it
stops improving and the best checkpoint is kept in models/clinicalbert_finetuned/, together
with trainer_state.json (the per-epoch history that src/report.py plots).

Run:  python src/train.py
"""

import logging
import os
import shutil
import sys
import warnings
from datetime import datetime

import pandas as pd
import torch
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from torch.utils.data import Dataset
from transformers import (
    AutoModelForSequenceClassification,
    AutoTokenizer,
    DataCollatorWithPadding,
    EarlyStoppingCallback,
    Trainer,
    TrainerCallback,
    TrainingArguments,
)

warnings.filterwarnings("ignore", category=UserWarning, module="torch")

# Put the project root FIRST on the path, so our `src` package wins over any other installed `src`
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from src.config import (  # noqa: E402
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
    EARLY_STOPPING_PATIENCE,
)

LOG_DIR = MODEL_DIR / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler(sys.stdout), logging.FileHandler(LOG_DIR / "training.log")],
)
logger = logging.getLogger(__name__)
# Hugging Face downloads log every HTTP request at INFO; keep the training log about training
logging.getLogger("httpx").setLevel(logging.WARNING)


class EpochLogger(TrainerCallback):
    """Write one line per epoch to training.log, so the log tells the story of the run."""

    last_epoch = None

    def on_evaluate(self, args, state, control, metrics=None, **kwargs):
        # The final trainer.evaluate() re-scores the kept checkpoint; log_metrics() reports that one
        if metrics and state.epoch != self.last_epoch:
            self.last_epoch = state.epoch
            logger.info(
                f"Epoch {state.epoch:>4.1f}  val_loss {metrics['eval_loss']:.4f}  "
                f"val_acc {metrics['eval_accuracy']:.4f}  val_f1 {metrics['eval_f1']:.4f}"
            )


class SymptomDataset(Dataset):
    """Tokenises one symptom text per item and attaches its label."""
    def __init__(self, texts, labels, tokenizer, max_length=128):
        self.texts = texts
        self.labels = labels
        self.tokenizer = tokenizer
        self.max_length = max_length

    def __len__(self):
        return len(self.texts)

    def __getitem__(self, idx):
        text = self.texts[idx]
        label = self.labels[idx]

        encoding = self.tokenizer(
            text,
            truncation=True,
            padding="max_length",
            max_length=self.max_length,
            return_tensors="pt"
        )

        # Remove the batch dimension ([1, seq_len] -> [seq_len])
        for key, value in encoding.items():
            encoding[key] = value.squeeze(0)
        encoding["labels"] = torch.tensor(label, dtype=torch.long)
        return encoding


def compute_metrics(eval_pred):
    """Accuracy plus weighted precision, recall and F1 on the validation set."""
    logits, labels = eval_pred
    preds = logits.argmax(axis=-1)
    acc = accuracy_score(labels, preds)
    prec, rec, f1, _ = precision_recall_fscore_support(labels, preds, average="weighted", zero_division=0)
    return {"accuracy": acc, "precision": prec, "recall": rec, "f1": f1}


def log_metrics(metrics):
    """Log the validation metrics of the kept (best) checkpoint."""
    logger.info("Validation metrics of the best checkpoint:")
    logger.info(f"  Loss:       {metrics['eval_loss']:.4f}")
    logger.info(f"  Accuracy:   {metrics['eval_accuracy']:.2%}")
    logger.info(f"  Precision:  {metrics['eval_precision']:.4f}")
    logger.info(f"  Recall:     {metrics['eval_recall']:.4f}")
    logger.info(f"  F1 Score:   {metrics['eval_f1']:.4f}")

def main():
    try:
        train_df = pd.read_csv(PROCESSED_DATA_DIR / "train.csv")
        val_df = pd.read_csv(PROCESSED_DATA_DIR / "val.csv")
    except FileNotFoundError as e:
        logger.error(f"{e}. Run src/data_preprocessing.py first.")
        sys.exit(1)
    logger.info(f"Loaded {len(train_df)} training samples and {len(val_df)} validation samples.")

    logger.info(f"Initializing tokenizer from {TOKENIZER_NAME}...")
    tokenizer = AutoTokenizer.from_pretrained(TOKENIZER_NAME)

    train_dataset = SymptomDataset(
        texts=train_df["symptoms"].tolist(),
        labels=train_df["label"].tolist(),
        tokenizer=tokenizer,
        max_length=MAX_SEQ_LENGTH
    )
    val_dataset = SymptomDataset(
        texts=val_df["symptoms"].tolist(),
        labels=val_df["label"].tolist(),
        tokenizer=tokenizer,
        max_length=MAX_SEQ_LENGTH
    )

    data_collator = DataCollatorWithPadding(tokenizer)

    num_unique_labels = train_df["label"].nunique()
    logger.info(f"Loading model {MODEL_NAME} with {num_unique_labels} labels...")
    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=num_unique_labels
    )

    training_args = TrainingArguments(
        output_dir=MODEL_DIR,
        num_train_epochs=NUM_EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        learning_rate=LEARNING_RATE,
        save_total_limit=SAVE_TOTAL_LIMIT,
        save_strategy="epoch",
        eval_strategy="epoch",
        load_best_model_at_end=LOAD_BEST_MODEL_AT_END,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        logging_dir=LOG_DIR,
        fp16=torch.cuda.is_available(),
        logging_steps=50
    )

    logger.info("Training hyperparameters:")
    logger.info(f"  Epochs: {NUM_EPOCHS}")
    logger.info(f"  Batch size: {BATCH_SIZE}")
    logger.info(f"  Learning rate: {LEARNING_RATE}")
    logger.info(f"  Save total limit: {SAVE_TOTAL_LIMIT}")
    logger.info(f"  Using GPU: {torch.cuda.is_available()}")

    # Stop when validation loss has not improved for EARLY_STOPPING_PATIENCE epochs in a row.
    # The callback needs the best checkpoint to be reloaded at the end, so it is only
    # used when LOAD_BEST_MODEL_AT_END is on. Set the patience to 0 to turn it off.
    callbacks = [EpochLogger()]
    if LOAD_BEST_MODEL_AT_END and EARLY_STOPPING_PATIENCE > 0:
        callbacks.append(EarlyStoppingCallback(early_stopping_patience=EARLY_STOPPING_PATIENCE))
        logger.info(f"  Early stopping patience: {EARLY_STOPPING_PATIENCE} epochs")
    else:
        logger.info("  Early stopping: off")

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        data_collator=data_collator,
        compute_metrics=compute_metrics,
        callbacks=callbacks
    )

    start_time = datetime.now()
    logger.info(f"Training started at: {start_time}")
    trainer.train()
    end_time = datetime.now()

    log_metrics(trainer.evaluate())

    logger.info(f"Saving best model to: {MODEL_DIR}")
    trainer.save_model(MODEL_DIR)

    # Keep the per-epoch history next to the model, then delete the intermediate checkpoints:
    # they duplicate the saved weights and add the optimizer state (over 1 GB), which is only
    # needed to resume an interrupted run.
    trainer.state.save_to_json(str(MODEL_DIR / "trainer_state.json"))
    for checkpoint in MODEL_DIR.glob("checkpoint-*"):
        shutil.rmtree(checkpoint, ignore_errors=True)
        logger.info(f"Removed intermediate checkpoint {checkpoint.name}")

    logger.info(f"Training completed at {end_time} (duration {end_time - start_time})")


if __name__ == "__main__":
    main()
