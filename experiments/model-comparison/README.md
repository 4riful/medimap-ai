# Model comparison

An experiment that compared three Transformer backbones for the symptom-to-department task. It is the record of how
the model was chosen. The maintained code is in [`symptom_classifier/`](../../symptom_classifier).

| Model | Pre-trained on | Test accuracy | Macro F1 | Results |
|---|---|---|---|---|
| `bert-base-uncased` | Books and Wikipedia | 58.3 % (28 of 48) | 0.52 | [metrics](models/bert_base/evaluation_metrics.txt) · [log](models/bert_base/logs/training.log) |
| `distilbert-base-uncased` | Distilled from BERT-base | 66.7 % (32 of 48) | 0.66 | [metrics](models/distilbert/evaluation_metrics.txt) · [curves](models/distilbert/plots/) |
| `emilyalsentzer/Bio_ClinicalBERT` | Biomedical papers, then MIMIC-III clinical notes | 70.8 % (34 of 48) | 0.70 | [metrics](models/clinicalbert_finetuned/evaluation_metrics.txt) · [curves](models/clinicalbert_finetuned/plots/) |

Setup: the 315-row dataset with all 12 departments (Radiology and Pediatrics were dropped later), 219 / 47 / 48
train / validation / test rows, 10 epochs, batch size 8, learning rate 2e-5 ([configs](configs/)). Each run was started with `python src/train.py --config configs/<name>.json`. The data
copies were removed from this folder, so the runs can't be repeated from here as they are.

The clinical model won, which is why the classifier uses Bio_ClinicalBERT.

These are not the final numbers. The dataset has many near-duplicate rows (the same symptom list with one symptom
dropped). This split put such twins on both sides of the train/test line, and it had two more departments, so the
scores above can't be compared with the final ones. The classifier's pipeline removes near-duplicates before splitting and reports lower but honest numbers. See
[docs/ml.md](../../docs/ml.md#evaluation).

Only code, configs, logs, metrics and curves are kept here. Model weights and the data copies were left out.
