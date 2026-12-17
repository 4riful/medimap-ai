# Symptom classifier: methodology and results

[Back to the overview](../README.md)

The classifier reads a short symptom description and suggests one of ten hospital departments. This page follows
the work in order: the data, the model choice, training, evaluation, and how a probability becomes an answer.

## Contents

- [ML pipeline](#ml-pipeline)
- [Dataset and preprocessing](#dataset-and-preprocessing)
- [Model selection](#model-selection)
- [Training configuration and results](#training-configuration-and-results)
- [Evaluation](#evaluation)
- [Conclusion](#conclusion)
- [Inference logic](#inference-logic)
- [Inference API](#inference-api)
- [Testing](#testing)

The task is multi-class text classification: a short symptom description in, one of ten departments out
(Cardiology, Dermatology, ENT, Endocrinology, Gastroenterology, General Medicine, Hematology, Neurology,
Orthopedics, Pulmonology).

## ML pipeline

Each step is a script, run from left to right. Every script after the split reads the split files.

![ML pipeline](diagrams/ml-pipeline.png)

The model weights (about 400 MB) and the processed splits are not committed; the scripts recreate them. The
results they produced are committed in [`symptom_classifier/reports/`](../symptom_classifier/reports/).

## Dataset and preprocessing

The data comes from the [SymbiPredict dataset](https://doi.org/10.17632/dv5z3v2xyd.1) (Mendeley Data, CC BY 4.0).
Getting it ready took two steps.

### Step 1: data transformation (symptom flags to text)

SymbiPredict is a table of yes/no answers, one column per symptom, with a disease at the end:

| itching | skin rash | fever | cough | ... | disease |
|---|---|---|---|---|---|
| yes | yes | no | no | ... | Fungal infection |

The "yes" columns were written out as a symptom list, and each disease was replaced by the department that treats
it. The result is `data/raw/symptoms.csv`:

| symptoms | department |
|---|---|
| itching, skin rash, nodal skin eruptions | Dermatology |

### Step 2: cleaning, de-duplication and splitting

`src/data_preprocessing.py` then prepares that file for training:

1. Start with the raw file: 315 rows.
2. Clean: lower-case the text, tidy the spacing and drop empty rows. 314 rows are left.
3. Keep ten departments: drop Radiology (patients don't choose it themselves) and Pediatrics (it depends on age,
   which the text doesn't have). 267 rows are left.
4. Remove near-copies: within a department, rows that share at least 70 % of their symptoms (Jaccard similarity)
   form a group, and only the row with the most symptoms in each group is kept. 171 rows are left.
5. Split: 70 % for training, 15 % for validation and 15 % for testing, with every department in each part. That
   gives 119, 26 and 26 rows.

Removing near-copies matters most. Many rows were the same list with one symptom dropped. Left in, a near-copy of a
training row lands in the test set, and the model scores well by remembering it. "Most of their symptoms" means a
Jaccard similarity of 0.7 or more.

![Rows per department before and after cleaning](../symptom_classifier/reports/figures/class_distribution.png)

## Model selection

The model was chosen by experiment. Three pre-trained models were fine-tuned with the same settings
([`experiments/model-comparison/`](../experiments/model-comparison/)). That comparison ran on an earlier version of
the data: all 12 departments, near-copies not removed, a 48-row test split and a fixed 10 epochs. Its numbers can't
be compared with the final ones, and the gap between the top two is only 2 test rows, but all three runs used the
same data and settings:

- `bert-base-uncased` (pre-trained on books and Wikipedia): 58.3 % test accuracy
- `distilbert-base-uncased` (distilled from BERT-base): 66.7 %
- `emilyalsentzer/Bio_ClinicalBERT` (biomedical papers, then MIMIC-III clinical notes): 70.8 %

On the cleaned data, Bio_ClinicalBERT was then compared with a classic baseline trained on the same rows: TF-IDF
features over words and word pairs, fed to logistic regression (`src/baseline.py`).

![Test accuracy by model](../symptom_classifier/reports/figures/model_comparison.png)

The likely reason Bio_ClinicalBERT wins is its pre-training on medical text. With 119 training rows, the baseline
can only match words it has seen in those rows, while ClinicalBERT has already met the vocabulary in clinical
notes.

### Model architecture

![Model architecture](diagrams/model-arch.png)

Fine-tuning trains the new head from scratch and updates the encoder's weights as well.

## Training configuration and results

`src/train.py` uses the Hugging Face `Trainer`. Settings live in `src/config.py` and can be overridden from `.env`.

- Optimiser: AdamW, learning rate 2e-5 with linear decay (the Trainer defaults, no warm-up)
- Batch size: 8
- Maximum sequence length: 128 tokens, which fits every symptom list
- Epochs: up to 50, with an evaluation on the validation set after each one
- Early stopping: stop after 3 epochs without a lower validation loss, then restore the best epoch
- Hardware: CPU, about 19 minutes

Validation loss was lowest at epoch 17 (0.974), and the weights from that epoch are the ones kept. The checkpoint is picked by loss rather than accuracy: with 26 validation rows, accuracy
moves in steps of about 4 points, and its peak (73 % at epoch 11) is as likely to be noise as a better model.

![Training curves](../symptom_classifier/reports/figures/training_curves.png)

The epoch-by-epoch numbers up to the kept epoch are in
[`reports/training_history.csv`](../symptom_classifier/reports/training_history.csv).

## Evaluation

`src/evaluate.py` scores the kept model on the 26 test rows, which played no part in training or in choosing the
checkpoint. `src/report.py` adds the baseline, the plots and [`metrics.json`](../symptom_classifier/reports/metrics.json).

- TF-IDF + logistic regression: 57.7 % accuracy, macro F1 0.56
- Fine-tuned Bio_ClinicalBERT: 69.2 % accuracy (18 of 26), macro F1 0.68. The right department is in its top three
  for 92.3 % of rows (24 of 26).

![Confusion matrix](../symptom_classifier/reports/figures/confusion_matrix.png)

Neurology, ENT and Orthopedics get every test row right and every prediction right, though that is only 2 or 3
rows each. General Medicine gets none of its 3 right, and the baseline fails on it too. Its test rows read like
other departments' rows: "high blood pressure, headache, dizziness, nosebleeds" goes to Cardiology (0.91), "skin
rash, itching, swelling, redness" to Dermatology (0.85), and "fatigue, depression, unexplained pain, sleep
disturbances" to Endocrinology (0.61). In this dataset General Medicine is a mix of conditions that also fit a
specialty, so the model has no clear pattern to learn for it.

![Per-department F1](../symptom_classifier/reports/figures/per_class_f1.png)

The confidence score is what decides how the bot words its answer, so it was checked against the test set:

| Top confidence | Test rows | Top guess right | Right department in top 3 |
|---|---|---|---|
| ≥ 0.7 | 16 | 13 (81 %) | 15 |
| 0.3 to 0.7 | 10 | 5 (50 %) | 9 |
| < 0.3 | 0 | | |

![Confidence vs correctness](../symptom_classifier/reports/figures/confidence_vs_correctness.png)

Above 0.7 the top guess is usually right, so the bot gives one department. Between 0.3 and 0.7 it's a coin flip,
but the right department is almost always in the top three, so the bot shows the top three. No test row fell below
0.3. In that case the model's answer is not used and keyword rules give one rough guess.

With 26 test rows, one row is worth about 4 points of accuracy. The baseline's 5-fold cross-validation on the 145
training and validation rows (55.9 % ± 7.4 %, printed by `src/baseline.py`) shows how much a score moves between splits, so read the numbers above as rough.

## Conclusion

On this test set the fine-tuned model scores about 12 points above the baseline (3 of 26 rows), within the
spread shown above. It is well suited to suggesting a short list of departments. It isn't reliable enough to give
a single answer when its confidence is below 0.7, and it never predicts General Medicine correctly.

## Inference logic

`src/inference.py` loads the model once and turns the probabilities into an answer with three tiers. The thresholds
come from `HIGH_CONFIDENCE_THRESHOLD` and `LOW_CONFIDENCE_THRESHOLD`.

![Inference decision logic](diagrams/inference.png)

## Inference API

- `POST /classify` takes `{"symptoms": "..."}` and returns `department`, `confidence`, `fallback`, `source`,
  `candidates` and `top_predictions`.
- `GET /health` reports whether the model is loaded, its departments and its thresholds. It needs no key.
- `GET /docs` serves the interactive OpenAPI docs.

When `CLASSIFIER_API_KEY` is set, `/classify` returns 401 unless the request has the matching `X-API-Key` header.
Text outside 5 to 1,000 characters gets a 422, and a missing model gets a 503 that says which script to run.

## Testing

```bash
cd symptom_classifier
pip install -r requirements-dev.txt
python -m pytest -q     # 27 tests, no trained model needed
```

The tests mock the model's probabilities, so they cover the three-tier rule, the keyword fallback, input
validation, the API key and the preprocessing functions without the 400 MB weights. GitHub Actions runs them on
every pull request and on pushes to main, together with ESLint and a production build for both sites and a syntax check of the API.
