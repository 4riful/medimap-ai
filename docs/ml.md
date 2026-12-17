# Symptom classifier: methodology and results

[Back to the overview](../README.md)

The classifier reads a short symptom description and suggests one of ten hospital departments. This page follows
the work in order: the data, the model choice, training, evaluation, and how a probability becomes an answer.

| Question | Short answer |
|---|---|
| What data? | 315 rows derived from SymbiPredict, 171 after cleaning and removing near-duplicates |
| Which model? | Bio_ClinicalBERT, fine-tuned. It beat BERT-base and DistilBERT in a 2025 comparison |
| How good? | 69 % test accuracy against 58 % for a TF-IDF baseline. The right department is in the top 3 for 92 % |
| How is it used? | One department when confidence is at least 0.7, otherwise a short list |

The task is multi-class text classification: a short symptom description in, one of ten departments out
(Cardiology, Dermatology, ENT, Endocrinology, Gastroenterology, General Medicine, Hematology, Neurology,
Orthopedics, Pulmonology).

## ML pipeline

Each step is a script, run in this order. Every output is either a file the next step reads or a report.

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

| Step | What happens | Rows left |
|---|---|---|
| Start | The raw file | 315 |
| Clean | Lower-case the text, tidy the spacing, drop empty rows | 314 |
| Keep ten departments | Drop Radiology (patients don't choose it themselves) and Pediatrics (it depends on age, which the text doesn't have) | 267 |
| Remove near-copies | Within a department, when two rows share most of their symptoms, keep only the fuller one | 171 |
| Split | 70 % for training, 15 % for validation, 15 % for testing, with every department in each part | 119 / 26 / 26 |

Removing near-copies matters most. Many rows were the same list with one symptom dropped. Left in, a near-copy of a
training row lands in the test set, and the model scores well by remembering it. "Most of their symptoms" means a
Jaccard similarity of 0.7 or more.

![Rows per department before and after cleaning](../symptom_classifier/reports/figures/class_distribution.png)

## Model selection

The model was chosen by experiment. In 2025 three pre-trained models were fine-tuned with the same recipe
([`experiments/model-comparison-2025/`](../experiments/model-comparison-2025/)). That split still had the near-duplicate
leak, so its numbers are optimistic, but the ranking held:

| Model | Pre-trained on | Test accuracy (2025 split) |
|---|---|---|
| `bert-base-uncased` | Books and Wikipedia | 58.3 % |
| `distilbert-base-uncased` | Distilled from BERT-base | 66.7 % |
| `emilyalsentzer/Bio_ClinicalBERT` | Biomedical papers, then MIMIC-III clinical notes | 70.8 % |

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

| Setting | Value |
|---|---|
| Optimiser | AdamW, learning rate 2e-5 with linear decay (Trainer defaults, no warm-up) |
| Batch size | 8 |
| Max sequence length | 128 tokens (every symptom list fits) |
| Epochs | Up to 50, evaluated on the validation set after each |
| Early stopping | Stop after 3 epochs without a lower validation loss, then restore the best epoch |
| Hardware | CPU, about 19 minutes |

Validation loss kept falling until epoch 17 (0.974). The three epochs after it didn't improve, so training stopped
and epoch 17 was restored. The checkpoint is picked by loss rather than accuracy: with 26 validation rows, accuracy
moves in steps of about 4 points, and its peak (73 % at epoch 11) is as likely to be noise as a better model.

![Training curves](../symptom_classifier/reports/figures/training_curves.png)

The epoch-by-epoch numbers are in
[`reports/training_history.csv`](../symptom_classifier/reports/training_history.csv), and each run writes one line per
epoch to `models/clinicalbert_finetuned/logs/training.log`:

```text
Epoch 16.0  val_loss 1.0449  val_acc 0.6538  val_f1 0.6284
Epoch 17.0  val_loss 0.9741  val_acc 0.6538  val_f1 0.6288
```

## Evaluation

`src/evaluate.py` scores the kept model on the 26 test rows, which played no part in training or in choosing the
checkpoint. `src/report.py` adds the baseline, the plots and [`metrics.json`](../symptom_classifier/reports/metrics.json).

| Model (same 26 test rows) | Accuracy | Macro F1 | Right department in top 3 |
|---|---|---|---|
| TF-IDF + logistic regression | 57.7 % | 0.56 | |
| Fine-tuned Bio_ClinicalBERT | 69.2 % (18 / 26) | 0.68 | 92.3 % (24 / 26) |

![Confusion matrix](../symptom_classifier/reports/figures/confusion_matrix.png)

Neurology, ENT and Orthopedics get all their test rows right, though that is only 2 or 3 rows each. General Medicine
gets none of its 3 right.
Its rows (fever, fatigue, body ache) overlap with every other department, and the model sends them elsewhere. The
baseline fails on it too.

![Per-department F1](../symptom_classifier/reports/figures/per_class_f1.png)

The confidence score is what decides how the bot words its answer, so it was checked against the test set:

| Top confidence | Test rows | Top guess right | Right department in top 3 |
|---|---|---|---|
| ≥ 0.7 | 16 | 13 (81 %) | 15 |
| 0.3 to 0.7 | 10 | 5 (50 %) | 9 |
| < 0.3 | 0 | | |

![Confidence vs correctness](../symptom_classifier/reports/figures/confidence_vs_correctness.png)

Above 0.7 the top guess is usually right, so the bot gives one department. Below 0.7 it's a coin flip, but the right
department is almost always in the top three, so the bot shows three options.

With 26 test rows, one row is worth about 4 points of accuracy. The baseline's 5-fold cross-validation on the 145
training and validation rows (55.9 % ± 7.4 %, printed by `src/baseline.py`) shows how much a score moves between splits, so read the numbers above as rough.

## Conclusion

On this data the fine-tuned model beats a sensible baseline by about 12 points and is well suited to
suggesting a short list of departments. It isn't reliable enough to give a single answer when its confidence is
below 0.7, and it handles vague, general complaints badly.

## Inference logic

`src/inference.py` loads the model once and turns the probabilities into an answer with three tiers. The thresholds
come from `HIGH_CONFIDENCE_THRESHOLD` and `LOW_CONFIDENCE_THRESHOLD`.

![Inference decision logic](diagrams/inference.png)

## Inference API

| Endpoint | Purpose |
|---|---|
| `POST /classify` | `{"symptoms": "..."}` → `department`, `confidence`, `fallback`, `source`, `candidates`, `top_predictions` |
| `GET /health` | Whether the model is loaded, its departments and thresholds (no key needed) |
| `GET /docs` | Interactive OpenAPI docs |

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
