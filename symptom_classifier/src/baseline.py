"""
baseline.py
-----------
A simple, fast reference model to compare the fine-tuned ClinicalBERT against:
TF-IDF word and word-pair features + logistic regression, trained on exactly the same
train/validation/test files that src/data_preprocessing.py writes.

It reports:
  - accuracy and macro F1 on the test set (same 26 rows ClinicalBERT is scored on);
  - 5-fold stratified cross-validation on train+validation, because a 26-row test set
    is small enough that one or two rows change the score by several points.

Results are written to models/baseline_metrics.txt.

Run:  python src/baseline.py
"""

import os
import sys

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import StratifiedKFold, cross_validate
from sklearn.pipeline import make_pipeline

# Put the project root FIRST on the path, so our `src` package wins over any other installed `src`
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from src.config import BASE_DIR, PROCESSED_DATA_DIR  # noqa: E402

SEED = 42
OUTPUT_PATH = BASE_DIR / "models" / "baseline_metrics.txt"


def build_model():
    return make_pipeline(
        TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True),
        LogisticRegression(max_iter=2000, C=10, random_state=SEED),
    )


def main():
    train = pd.read_csv(PROCESSED_DATA_DIR / "train.csv")
    val = pd.read_csv(PROCESSED_DATA_DIR / "val.csv")
    test = pd.read_csv(PROCESSED_DATA_DIR / "test.csv")

    # Fit on train+validation (ClinicalBERT uses validation only to pick its best epoch)
    fit_data = pd.concat([train, val], ignore_index=True)
    model = build_model().fit(fit_data["symptoms"], fit_data["department"])
    predictions = model.predict(test["symptoms"])

    test_acc = accuracy_score(test["department"], predictions)
    test_f1 = f1_score(test["department"], predictions, average="macro", zero_division=0)

    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
    cv = cross_validate(build_model(), fit_data["symptoms"], fit_data["department"],
                        cv=folds, scoring=["accuracy", "f1_macro"])

    report = "\n".join([
        "Baseline: TF-IDF (1-2 word n-grams) + logistic regression",
        f"Test set ({len(test)} rows): accuracy {test_acc:.4f}, macro F1 {test_f1:.4f}",
        f"5-fold CV on train+val ({len(fit_data)} rows): "
        f"accuracy {cv['test_accuracy'].mean():.4f} ± {cv['test_accuracy'].std():.4f}, "
        f"macro F1 {cv['test_f1_macro'].mean():.4f} ± {cv['test_f1_macro'].std():.4f}",
        "",
        classification_report(test["department"], predictions, zero_division=0),
    ])
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(report)
    print(report)
    print(f"Saved to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
