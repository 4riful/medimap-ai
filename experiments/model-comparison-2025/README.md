# Model comparison (May 2025)

An archived experiment that compared three Transformer backbones for the symptom → department task before the
current classifier was built. It is kept for the record of **how the model was chosen**. The code that is maintained
lives in [`symptom_classifier/`](../../symptom_classifier).

| Backbone | Pre-trained on | Test accuracy | Result |
|---|---|---|---|
| `bert-base-uncased` | Books and Wikipedia | 58.3 % | [metrics](models/bert_base/evaluation_metrics.txt) · [log](models/bert_base/logs/training.log) |
| `distilbert-base-uncased` | Distilled from BERT-base | 66.7 % | [metrics](models/distilbert/evaluation_metrics.txt) · [curves](models/distilbert/plots/) |
| `emilyalsentzer/Bio_ClinicalBERT` | MIMIC-III clinical notes | **70.8 %** | [metrics](models/clinicalbert_finetuned/evaluation_metrics.txt) · [curves](models/clinicalbert_finetuned/plots/) |

Setup: the same 315-row dataset, 219 / 47 / 48 train / validation / test rows, 10 epochs, batch size 8, learning rate
2e-5 ([configs](configs/)). Run with `python src/train.py --config configs/<name>.json`.

**What it showed:** the clinical model won, which is why Bio_ClinicalBERT is used today.

**Why its numbers are not the final ones:** the dataset has many near-duplicate rows (the same symptom list in a
slightly different order). This split put such twins on both sides of the train/test line, so the scores above are
optimistic. The current pipeline removes near-duplicates before splitting and reports lower but honest numbers. See
the root [README](../../README.md#evaluation).

Only code, configs, logs, metrics and curves are kept here. Model weights and the data copies were left out.
