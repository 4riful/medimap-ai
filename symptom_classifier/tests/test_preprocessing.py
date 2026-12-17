"""Cleaning and near-duplicate removal in src/data_preprocessing.py."""

import pandas as pd

from src.data_preprocessing import clean_data, remove_near_duplicates, validate_input_data


def test_clean_data_normalises_text_and_drops_excluded():
    df = pd.DataFrame({
        "symptoms": ["  Itching,  Skin Rash ", "itching, skin rash", "fever, cough"],
        "department": ["Dermatology ", "Dermatology", "Radiology"],
    })
    cleaned = clean_data(df)
    assert cleaned.to_dict("records") == [{"symptoms": "itching, skin rash", "department": "Dermatology"}]


def test_validate_drops_missing_rows():
    df = pd.DataFrame({"symptoms": ["fever", "#"], "department": ["General Medicine", None]})
    assert len(validate_input_data(df)) == 1


def test_near_duplicates_keep_the_longest_row():
    df = pd.DataFrame({
        "symptoms": [
            "itching, skin rash, nodal skin eruptions, patches",
            "itching, skin rash, nodal skin eruptions",      # subset of the first
            "fever, chills, body ache",
        ],
        "department": ["Dermatology", "Dermatology", "General Medicine"],
    })
    kept = remove_near_duplicates(df)
    assert kept["symptoms"].tolist() == [df["symptoms"][0], df["symptoms"][2]]


def test_near_duplicates_are_per_department():
    df = pd.DataFrame({
        "symptoms": ["headache, nausea, dizziness", "headache, nausea, dizziness, vomiting"],
        "department": ["Neurology", "Gastroenterology"],
    })
    assert len(remove_near_duplicates(df)) == 2
