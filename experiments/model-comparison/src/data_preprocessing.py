# Author: Your Name
# Created: 2025-01-19
# Description: Data preprocessing for symptom classification model with PrettyTable logging

import os
import json
import logging
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from prettytable import PrettyTable

# --------------------------------------------------------------------------- #
# Logging configuration
logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger(__name__)

# --------------------------------------------------------------------------- #
RAW_DATA_PATH  = "data/raw/symptoms.csv"
PROCESSED_DIR  = "data/processed/"
TRAIN_FILE     = os.path.join(PROCESSED_DIR, "train.csv")
VAL_FILE       = os.path.join(PROCESSED_DIR, "val.csv")
TEST_FILE      = os.path.join(PROCESSED_DIR, "test.csv")

# --------------------------------------------------------------------------- #

def _log_table(title: str, df: pd.DataFrame) -> None:
    """Pretty-print a DataFrame using PrettyTable."""
    logger.info(f"\n=== {title} ===")
    pt = PrettyTable()
    pt.field_names = list(df.columns)
    for _, row in df.iterrows():
        pt.add_row(row.tolist())
    logger.info("\n" + pt.get_string())
    logger.info("")

# --------------------------------------------------------------------------- #

def validate_input_data(df: pd.DataFrame) -> pd.DataFrame:
    """Ensure required columns exist and drop rows with NaNs."""
    required = ["symptoms", "department"]
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns: {missing}")

    before_len = len(df)
    df = df.dropna(subset=required)
    dropped = before_len - len(df)

    table = pd.DataFrame({
        "Step":   ["Validate", "Validate"],
        "Action": ["Loaded rows", "Dropped NaNs"],
        "Count":  [before_len, dropped]
    })
    _log_table("Validation", table)

    return df

# --------------------------------------------------------------------------- #

def clean_data(df: pd.DataFrame) -> pd.DataFrame:
    """Basic text normalization and duplicate removal."""
    before_len = len(df)

    # Normalize text
    df["symptoms"]   = df["symptoms"].str.strip().str.replace(r"\s+", " ", regex=True)
    df["department"] = df["department"].str.strip()

    df = df.drop_duplicates()
    removed = before_len - len(df)

    table = pd.DataFrame({
        "Step":   ["Clean", "Clean", "Clean"],
        "Action": ["Before cleaning", "Duplicates removed", "After cleaning"],
        "Count":  [before_len, removed, len(df)]
    })
    _log_table("Cleaning", table)

    return df

# --------------------------------------------------------------------------- #

def encode_labels(df: pd.DataFrame):
    """Label‐encode departments and save the mapping."""
    dist = df["department"].value_counts().reset_index()
    dist.columns = ["Department", "Count"]
    _log_table("Department Distribution", dist)

    encoder = LabelEncoder()
    df["label"] = encoder.fit_transform(df["department"])

    mapping_dict = {int(i): cls for i, cls in enumerate(encoder.classes_)}
    mapping_df = pd.DataFrame({
        "Label ID": list(mapping_dict.keys()),
        "Department": list(mapping_dict.values())
    })
    _save_label_mapping(mapping_dict)
    _log_table("Label Mapping", mapping_df)

    return df, encoder

# --------------------------------------------------------------------------- #

def _save_label_mapping(mapping: dict) -> None:
    os.makedirs(PROCESSED_DIR, exist_ok=True)
    with open(os.path.join(PROCESSED_DIR, "label_mapping.json"), "w") as f:
        json.dump(mapping, f, indent=4)

# --------------------------------------------------------------------------- #

def split_data(df: pd.DataFrame):
    """Stratified split into train/val/test (70/15/15)."""
    train, tmp = train_test_split(df, test_size=0.30, random_state=42, stratify=df["label"])
    val, test = train_test_split(tmp, test_size=0.50, random_state=42, stratify=tmp["label"])

    counts = pd.DataFrame({
        "Set":   ["Train", "Validation", "Test"],
        "Count": [len(train), len(val), len(test)]
    })
    _log_table("Data Splits", counts)

    return train, val, test

# --------------------------------------------------------------------------- #

def save_data(train_df, val_df, test_df) -> None:
    train_df.to_csv(TRAIN_FILE, index=False)
    val_df.to_csv(VAL_FILE,   index=False)
    test_df.to_csv(TEST_FILE, index=False)

    table = pd.DataFrame({
        "File":       ["train.csv", "val.csv", "test.csv"],
        "Rows Saved": [len(train_df), len(val_df), len(test_df)]
    })
    _log_table("Saved Files", table)

# --------------------------------------------------------------------------- #

def main() -> None:
    os.makedirs(PROCESSED_DIR, exist_ok=True)
    try:
        logger.info("=== Starting Preprocessing ===")
        if not os.path.exists(RAW_DATA_PATH):
            raise FileNotFoundError(f"Raw file not found: {RAW_DATA_PATH}")

        df = pd.read_csv(RAW_DATA_PATH)
        df = validate_input_data(df)
        df = clean_data(df)
        df, _ = encode_labels(df)
        train_df, val_df, test_df = split_data(df)
        save_data(train_df, val_df, test_df)

        logger.info("=== Preprocessing Completed Successfully ===")
    except Exception as exc:
        logger.error(f"Preprocessing failed: {exc}", exc_info=True)
        exit(1)

# --------------------------------------------------------------------------- #
if __name__ == "__main__":
    main()
