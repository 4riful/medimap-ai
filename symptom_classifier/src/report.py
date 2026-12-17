"""
report.py
---------
Builds the reports/ folder from the processed data, the trained model, its training
history (trainer_state.json) and the TF-IDF baseline:

  reports/metrics.json                 headline numbers for the model and the baseline
  reports/classification_report.txt    per-class precision/recall/F1 of the model
  reports/baseline_report.txt          the same for the baseline
  reports/training_history.csv         validation loss/accuracy/F1 per epoch, plus training loss
  reports/figures/*.png                dataset, training, evaluation and confidence plots

Needs a trained model (src/train.py) and the processed split (src/data_preprocessing.py).

Run:  python src/report.py
"""

import json
import os
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score  # noqa: E402

# Put the project root FIRST on the path, so our `src` package wins over any other installed `src`
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from src.baseline import build_model  # noqa: E402
from src.config import (  # noqa: E402
    BASE_DIR,
    HIGH_CONFIDENCE_THRESHOLD,
    LOW_CONFIDENCE_THRESHOLD,
    MODEL_DIR,
    PROCESSED_DATA_DIR,
    RAW_DATA_DIR,
)
from src.data_preprocessing import (  # noqa: E402
    clean_data,
    remove_near_duplicates,
    validate_input_data,
)
from src.inference import predict_proba  # noqa: E402

REPORTS_DIR = BASE_DIR / "reports"
FIGURES_DIR = REPORTS_DIR / "figures"

# Results of the 2025 model comparison (experiments/model-comparison-2025 in the monorepo).
# That run used a 48-row test split taken before near-duplicates were removed, so near-copies
# of training rows were in its test set: the numbers are not comparable with the current split.
EARLIER_RESULTS_2025 = {"BERT-base": 0.5833, "DistilBERT": 0.6667, "ClinicalBERT": 0.7083}

# Plot style: white background so the PNGs read on GitHub's light and dark themes
BLUE, ORANGE, GRAY = "#257de0", "#f47230", "#a8a8a8"
TEXT, MUTED, GRID = "#191919", "#666666", "#e6e6e6"
plt.rcParams.update({
    "figure.facecolor": "white",
    "axes.facecolor": "white",
    "savefig.facecolor": "white",
    "figure.dpi": 150,
    "font.size": 10,
    "axes.titlesize": 12,
    "axes.titleweight": "bold",
    "axes.titlepad": 12,
    "axes.labelcolor": TEXT,
    "axes.edgecolor": MUTED,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "axes.grid": True,
    "grid.color": GRID,
    "grid.linewidth": 0.8,
    "axes.axisbelow": True,
    "xtick.color": MUTED,
    "ytick.color": MUTED,
    "text.color": TEXT,
    "legend.frameon": False,
})


def save(fig, name):
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / name, dpi=150)
    plt.close(fig)


# === Data ===
def dataset_stages():
    """Department counts of the raw file and after each cleaning step."""
    raw = pd.read_csv(RAW_DATA_DIR / "symptoms.csv")
    cleaned = clean_data(validate_input_data(raw.copy()))
    deduped = remove_near_duplicates(cleaned)
    return raw, cleaned, deduped


def model_predictions(test, labels):
    """Probability matrix (rows = test rows, columns = label ids) from the fine-tuned model."""
    index = {name: i for i, name in enumerate(labels)}
    probs = np.zeros((len(test), len(labels)))
    for row, text in enumerate(test["symptoms"]):
        for item in predict_proba(text):
            probs[row, index[item["department"]]] = item["confidence"]
    return probs


def confidence_tiers(top_conf, correct):
    """How many top-1 predictions fall in each confidence tier, and how many of those are right."""
    high, low = HIGH_CONFIDENCE_THRESHOLD, LOW_CONFIDENCE_THRESHOLD
    masks = {
        f">= {high}": top_conf >= high,
        f"{low} - {high}": (top_conf >= low) & (top_conf < high),
        f"< {low}": top_conf < low,
    }
    return {
        name: {"predictions": int(m.sum()), "correct": int(correct[m].sum()),
               "accuracy": round(float(correct[m].mean()), 4) if m.any() else None}
        for name, m in masks.items()
    }


def scores(y_true, y_pred):
    return {
        "accuracy": round(accuracy_score(y_true, y_pred), 4),
        "macro_f1": round(f1_score(y_true, y_pred, average="macro", zero_division=0), 4),
        "weighted_f1": round(f1_score(y_true, y_pred, average="weighted", zero_division=0), 4),
    }


# === Figures ===
def write_training_history(history, best_epoch):
    """One row per epoch: validation metrics, plus training loss in the epochs where it was logged (every 50 steps)."""
    rows, train_loss = [], None
    for h in history:
        if "loss" in h:
            train_loss = h["loss"]
        if "eval_loss" in h:
            epoch = round(h["epoch"])
            rows.append({
                "epoch": epoch,
                "train_loss": None if train_loss is None else round(train_loss, 4),
                "val_loss": round(h["eval_loss"], 4),
                "val_accuracy": round(h["eval_accuracy"], 4),
                "val_f1_weighted": round(h["eval_f1"], 4),
                "kept": "yes" if epoch == best_epoch else "",
            })
            train_loss = None
    pd.DataFrame(rows).to_csv(REPORTS_DIR / "training_history.csv", index=False)


def plot_class_distribution(raw, deduped):
    raw_counts = raw["department"].str.strip().value_counts()
    clean_counts = deduped["department"].value_counts().reindex(raw_counts.index, fill_value=0)
    order = raw_counts.sort_values().index
    y = np.arange(len(order))
    fig, ax = plt.subplots(figsize=(8, 5.5))
    ax.barh(y + 0.2, raw_counts[order], height=0.38, color=GRAY,
            label=f"Raw ({len(raw)} rows)")
    ax.barh(y - 0.2, clean_counts[order], height=0.38, color=BLUE,
            label=f"After cleaning and near-duplicate removal ({len(deduped)} rows)")
    for yi, dept in zip(y, order):
        ax.text(raw_counts[dept] + 0.5, yi + 0.2, str(raw_counts[dept]), va="center", fontsize=8, color=MUTED)
        label = str(clean_counts[dept]) if clean_counts[dept] else "dropped"
        ax.text(clean_counts[dept] + 0.5, yi - 0.2, label, va="center", fontsize=8, color=TEXT)
    ax.set_yticks(y, order)
    ax.set_xlabel("Rows")
    ax.set_title("Rows per department before and after cleaning")
    ax.grid(axis="y", visible=False)
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.12), ncol=2, fontsize=9)
    save(fig, "class_distribution.png")


def plot_training_curves(history, best_epoch):
    evals = [h for h in history if "eval_loss" in h]
    trains = [h for h in history if "loss" in h]
    ep = [h["epoch"] for h in evals]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 4.2))

    ax1.plot(ep, [h["eval_loss"] for h in evals], color=BLUE, lw=2, marker="o", ms=4,
             label="Validation loss")
    ax1.plot([h["epoch"] for h in trains], [h["loss"] for h in trains], color=ORANGE, lw=0,
             marker="s", ms=7, label="Training loss (every 50 steps)")
    ax1.set_ylabel("Cross-entropy loss")
    ax1.set_title("Loss per epoch")

    ax2.plot(ep, [h["eval_accuracy"] for h in evals], color=BLUE, lw=2, marker="o", ms=4,
             label="Validation accuracy")
    ax2.plot(ep, [h["eval_f1"] for h in evals], color=ORANGE, lw=2, marker="o", ms=4,
             label="Validation F1 (weighted)")
    ax2.set_ylim(0, 1)
    ax2.set_ylabel("Score")
    ax2.set_title("Validation accuracy and F1 per epoch")

    for ax in (ax1, ax2):
        ax.axvline(best_epoch, color=MUTED, ls="--", lw=1)
        ax.set_xlabel("Epoch")
        ax.legend(loc="lower left" if ax is ax1 else "lower right")
    ax1.text(best_epoch - 0.3, ax1.get_ylim()[1] * 0.97, f"best epoch {best_epoch}\n(kept model)",
             ha="right", va="top", fontsize=8, color=MUTED)
    fig.suptitle("ClinicalBERT fine-tuning on the 26-row validation set. Early stopping on validation loss "
                 "(patience 3); the saved history ends at the kept checkpoint.", fontsize=9, color=MUTED)
    save(fig, "training_curves.png")


def plot_confusion_matrix(y_true, y_pred, labels):
    cm = confusion_matrix(y_true, y_pred, labels=labels)
    fig, ax = plt.subplots(figsize=(7.5, 6.5))
    ax.imshow(cm, cmap="Blues", vmin=0, vmax=max(cm.max(), 1))
    for i in range(len(labels)):
        for j in range(len(labels)):
            if cm[i, j]:
                ax.text(j, i, cm[i, j], ha="center", va="center", fontsize=10,
                        color="white" if cm[i, j] > cm.max() / 2 else TEXT)
    ax.set_xticks(range(len(labels)), labels, rotation=45, ha="right")
    ax.set_yticks(range(len(labels)), labels)
    ax.set_xlabel("Predicted department")
    ax.set_ylabel("True department")
    ax.set_title(f"ClinicalBERT confusion matrix (test set, {len(y_true)} rows, counts)")
    ax.grid(False)
    for spine in ax.spines.values():
        spine.set_visible(False)
    save(fig, "confusion_matrix.png")


def plot_per_class_f1(y_true, model_pred, baseline_pred, labels):
    model_f1 = f1_score(y_true, model_pred, labels=labels, average=None, zero_division=0)
    base_f1 = f1_score(y_true, baseline_pred, labels=labels, average=None, zero_division=0)
    support = pd.Series(y_true).value_counts().reindex(labels, fill_value=0)
    x = np.arange(len(labels))
    fig, ax = plt.subplots(figsize=(10, 4.5))
    ax.bar(x - 0.2, model_f1, width=0.38, color=BLUE, label="ClinicalBERT (fine-tuned)")
    ax.bar(x + 0.2, base_f1, width=0.38, color=ORANGE, label="TF-IDF + logistic regression")
    for xi, m, b in zip(x, model_f1, base_f1):
        for offset, value in ((-0.2, m), (0.2, b)):
            if value == 0:
                ax.text(xi + offset, 0.01, "0", ha="center", va="bottom", fontsize=8, color=MUTED)
    ax.set_xticks(x, [f"{name} (n={support[name]})" for name in labels], rotation=30, ha="right", fontsize=8.5)
    ax.set_ylim(0, 1.15)
    ax.set_ylabel("F1 score")
    ax.set_title("Per-department F1 on the test set: ClinicalBERT vs baseline")
    ax.grid(axis="x", visible=False)
    ax.legend(loc="upper left", ncol=2)
    save(fig, "per_class_f1.png")


def plot_model_comparison(model_acc, baseline_acc, test_size):
    rows = [("TF-IDF + LogReg\n(current split)", baseline_acc, ORANGE, False)]
    rows += [(f"{name}\n(2025, leaky split)", acc, GRAY, True) for name, acc in EARLIER_RESULTS_2025.items()]
    rows.append(("ClinicalBERT\n(current split)", model_acc, BLUE, False))
    fig, ax = plt.subplots(figsize=(9, 4.5))
    for i, (name, acc, color, old) in enumerate(rows):
        ax.bar(i, acc, width=0.6, color=color, hatch="//" if old else None, edgecolor="white", lw=0)
        ax.text(i, acc + 0.02, f"{acc:.1%}", ha="center", fontsize=9)
    ax.set_xticks(range(len(rows)), [r[0] for r in rows], fontsize=8.5)
    ax.set_ylim(0, 1)
    ax.yaxis.set_major_formatter(matplotlib.ticker.PercentFormatter(1.0))
    ax.set_ylabel("Test accuracy")
    ax.set_title("Test accuracy by model")
    ax.grid(axis="x", visible=False)
    ax.text(0.99, 0.97,
            f"Current split: {test_size} test rows, near-duplicates removed.\n"
            "2025 runs (hatched): 48-row test split that still contained\n"
            "near-copies of training rows, so they overstate accuracy.",
            transform=ax.transAxes, ha="right", va="top", fontsize=8, color=MUTED)
    save(fig, "model_comparison.png")


def plot_confidence(top_conf, correct):
    bins = np.linspace(0, 1, 11)
    fig, ax = plt.subplots(figsize=(8, 4.2))
    ax.hist([top_conf[correct], top_conf[~correct]], bins=bins, stacked=True,
            color=[BLUE, ORANGE], edgecolor="white", linewidth=2,
            label=[f"Correct ({correct.sum()})", f"Wrong ({(~correct).sum()})"])
    for t in (LOW_CONFIDENCE_THRESHOLD, HIGH_CONFIDENCE_THRESHOLD):
        ax.axvline(t, color=MUTED, ls="--", lw=1)
    top = ax.get_ylim()[1] * 1.12
    ax.set_ylim(0, top)
    for x, text in [(LOW_CONFIDENCE_THRESHOLD / 2, "keyword fallback"),
                    ((LOW_CONFIDENCE_THRESHOLD + HIGH_CONFIDENCE_THRESHOLD) / 2, "weak guess / candidates"),
                    ((HIGH_CONFIDENCE_THRESHOLD + 1) / 2, "single department")]:
        ax.text(x, top * 0.96, text, ha="center", va="top", fontsize=8, color=MUTED)
    ax.set_xlim(0, 1)
    ax.yaxis.set_major_locator(matplotlib.ticker.MaxNLocator(integer=True))
    ax.set_xlabel("Top-1 confidence (softmax probability)")
    ax.set_ylabel("Test rows")
    ax.set_title("ClinicalBERT confidence vs correctness on the test set")
    ax.grid(axis="x", visible=False)
    ax.legend(loc="center left")
    save(fig, "confidence_vs_correctness.png")


def main():
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)

    raw, cleaned, deduped = dataset_stages()
    train = pd.read_csv(PROCESSED_DATA_DIR / "train.csv")
    val = pd.read_csv(PROCESSED_DATA_DIR / "val.csv")
    test = pd.read_csv(PROCESSED_DATA_DIR / "test.csv")
    with open(PROCESSED_DATA_DIR / "label_mapping.json") as f:
        mapping = {int(k): v for k, v in json.load(f).items()}
    labels = [mapping[i] for i in sorted(mapping)]
    y_true = test["department"].to_numpy()

    # Fine-tuned model
    probs = model_predictions(test, labels)
    model_pred = np.array(labels)[probs.argmax(axis=1)]
    top_conf = probs.max(axis=1)
    correct = model_pred == y_true
    top3 = np.argsort(-probs, axis=1)[:, :3]
    top3_hits = [label in np.array(labels)[row] for label, row in zip(y_true, top3)]

    # Baseline, fitted exactly as in src/baseline.py
    fit_data = pd.concat([train, val], ignore_index=True)
    baseline_pred = build_model().fit(fit_data["symptoms"], fit_data["department"]).predict(test["symptoms"])

    with open(MODEL_DIR / "trainer_state.json") as f:
        state = json.load(f)
    best_step = state["best_global_step"]
    best_epoch = next(round(h["epoch"]) for h in state["log_history"]
                      if h.get("step") == best_step and "eval_loss" in h)

    metrics = {
        "model": {
            "name": "Bio_ClinicalBERT, fine-tuned",
            **scores(y_true, model_pred),
            "top3_accuracy": round(float(np.mean(top3_hits)), 4),
            "best_epoch": best_epoch,
            "best_val_loss": round(state["best_metric"], 4),
        },
        "baseline": {"name": "TF-IDF (1-2 grams) + logistic regression", **scores(y_true, baseline_pred)},
        "dataset": {
            "raw_rows": len(raw),
            "after_cleaning": len(cleaned),
            "after_near_duplicate_removal": len(deduped),
            "train": len(train),
            "val": len(val),
            "test": len(test),
            "departments": labels,
        },
        "thresholds": {"high": HIGH_CONFIDENCE_THRESHOLD, "low": LOW_CONFIDENCE_THRESHOLD},
        "confidence_tiers_test": confidence_tiers(top_conf, correct),
    }
    (REPORTS_DIR / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")
    (REPORTS_DIR / "classification_report.txt").write_text(
        f"Bio_ClinicalBERT, fine-tuned: test set ({len(test)} rows)\n\n"
        + classification_report(y_true, model_pred, labels=labels, zero_division=0))
    (REPORTS_DIR / "baseline_report.txt").write_text(
        f"TF-IDF (1-2 grams) + logistic regression: test set ({len(test)} rows)\n\n"
        + classification_report(y_true, baseline_pred, labels=labels, zero_division=0))

    write_training_history(state["log_history"], best_epoch)

    plot_class_distribution(raw, deduped)
    plot_training_curves(state["log_history"], best_epoch)
    plot_confusion_matrix(y_true, model_pred, labels)
    plot_per_class_f1(y_true, model_pred, baseline_pred, labels)
    plot_model_comparison(metrics["model"]["accuracy"], metrics["baseline"]["accuracy"], len(test))
    plot_confidence(top_conf, correct)

    print(json.dumps(metrics, indent=2))
    print(f"Reports written to {REPORTS_DIR.relative_to(BASE_DIR)}/")


if __name__ == "__main__":
    main()
