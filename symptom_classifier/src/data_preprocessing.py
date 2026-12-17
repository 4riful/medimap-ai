"""
data_preprocessing.py
---------------------
Turns the raw symptom CSV into train/validation/test sets for the classifier:
clean text and labels, drop excluded departments, remove near-duplicates, encode labels,
then make a stratified 70/15/15 split.
"""

import json
import logging
import os
import sys

import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

# Put the project root FIRST on the path, so our `src` package wins over any other installed `src`
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from src.config import PROCESSED_DATA_DIR, RAW_DATA_DIR  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

RAW_DATA_PATH = RAW_DATA_DIR / "symptoms.csv"
SEED = 42

# Departments left out of the classifier's targets.
# Radiology is a diagnostic service that other doctors refer to, not a place patients
# are triaged to. Pediatrics depends on the patient's age, which symptom text doesn't carry.
EXCLUDED_DEPARTMENTS = {"Radiology", "Pediatrics"}

# Two rows of the same department whose symptom sets overlap at least this much
# (Jaccard similarity) are treated as near-duplicates.
NEAR_DUPLICATE_THRESHOLD = 0.7


def validate_input_data(df):
    """Check that the required columns are present and drop rows with missing values."""
    required_columns = ["symptoms", "department"]
    if not all(col in df.columns for col in required_columns):
        raise ValueError(f"Input CSV is missing required columns: {required_columns}")

    if df.isnull().any().any():
        logger.warning("Missing values found in data. Dropping rows with missing values.")
        df = df.dropna()

    return df


def clean_data(df):
    """Normalise text and labels, drop exact duplicates and the excluded departments."""
    logger.info("Cleaning data...")
    df = df.copy()
    # Lowercase, trim and collapse repeated whitespace
    df["symptoms"] = df["symptoms"].str.lower().str.strip().str.replace(r"\s+", " ", regex=True)
    df["department"] = df["department"].str.strip()
    df = df.drop_duplicates()

    excluded = df["department"].isin(EXCLUDED_DEPARTMENTS)
    if excluded.any():
        logger.info(f"Dropping {excluded.sum()} rows from excluded departments: {sorted(EXCLUDED_DEPARTMENTS)}")
        df = df[~excluded]

    return df.reset_index(drop=True)


def remove_near_duplicates(df, threshold=NEAR_DUPLICATE_THRESHOLD):
    """
    Keep one row per group of near-duplicate symptom lists.

    Many rows in the raw data are the same symptom list with one item dropped. If they
    stay, near-copies of a training row land in the validation and test sets and the
    reported accuracy is inflated. Rows are compared as sets of comma-separated
    symptoms within each department. Rows linked by a Jaccard similarity of at least
    `threshold` form a group, directly or through other rows, and only the row with
    the most symptoms in each group is kept.
    """
    logger.info("Removing near-duplicate rows...")
    df = df.reset_index(drop=True)
    symptom_sets = [
        frozenset(item.strip() for item in text.split(',') if item.strip())
        for text in df['symptoms']
    ]

    # Union-find over row positions
    parent = list(range(len(df)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for _, positions in df.groupby('department').indices.items():
        for a_idx, a in enumerate(positions):
            for b in positions[:a_idx]:
                set_a, set_b = symptom_sets[a], symptom_sets[b]
                union = len(set_a | set_b)
                if union and len(set_a & set_b) / union >= threshold:
                    parent[find(a)] = find(b)

    df = df.assign(_group=[find(i) for i in range(len(df))],
                   _size=[len(s) for s in symptom_sets])
    # Stable sort keeps the earliest row when two rows have the same number of symptoms
    kept = (
        df.sort_values('_size', ascending=False, kind='stable')
          .drop_duplicates('_group')
          .sort_index()
          .drop(columns=['_group', '_size'])
    )
    logger.info(f"Kept {len(kept)} of {len(df)} rows after removing near-duplicates.")
    return kept.reset_index(drop=True)


def encode_labels(df):
    """Add an integer `label` column (alphabetical department order) and save the mapping."""
    logger.info(f"Department label distribution after cleaning:\n{df['department'].value_counts()}")
    label_encoder = LabelEncoder()
    df["label"] = label_encoder.fit_transform(df["department"])
    logger.info(f"Found {len(label_encoder.classes_)} departments.")

    label_mapping = {index: label for index, label in enumerate(label_encoder.classes_)}
    with open(PROCESSED_DATA_DIR / "label_mapping.json", "w") as f:
        json.dump(label_mapping, f, indent=4)
    return df


def split_data(df):
    """Stratified 70/15/15 split into train, validation and test sets."""
    train_data, temp_data = train_test_split(df, test_size=0.3, random_state=SEED, stratify=df["label"])
    val_data, test_data = train_test_split(temp_data, test_size=0.5, random_state=SEED,
                                           stratify=temp_data["label"])
    return train_data, val_data, test_data


def main():
    if not RAW_DATA_PATH.exists():
        logger.error(f"Raw data file not found at: {RAW_DATA_PATH}")
        sys.exit(1)
    PROCESSED_DATA_DIR.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(RAW_DATA_PATH)
    df = validate_input_data(df)
    df = clean_data(df)
    df = remove_near_duplicates(df)
    df = encode_labels(df)

    for name, split in zip(("train", "val", "test"), split_data(df)):
        split.to_csv(PROCESSED_DATA_DIR / f"{name}.csv", index=False)
        logger.info(f"Saved {len(split)} rows to {name}.csv")
    logger.info("Data preprocessing completed successfully!")


if __name__ == "__main__":
    main()
