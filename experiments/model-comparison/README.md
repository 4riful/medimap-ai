# Model comparison

An experiment that compared three Transformer backbones for the symptom-to-department task. It is the record of how
the model was chosen. The maintained code is in [`symptom_classifier/`](../../symptom_classifier).

- `bert-base-uncased` (pre-trained on books and Wikipedia): 58.3 % test accuracy.
  [metrics](models/bert_base/evaluation_metrics.txt), [log](models/bert_base/logs/training.log)
- `distilbert-base-uncased` (distilled from BERT-base): 66.7 %.
  [metrics](models/distilbert/evaluation_metrics.txt), [curves](models/distilbert/plots/)
- `emilyalsentzer/Bio_ClinicalBERT` (biomedical papers, then MIMIC-III clinical notes): 70.8 %.
  [metrics](models/clinicalbert_finetuned/evaluation_metrics.txt), [curves](models/clinicalbert_finetuned/plots/)

Setup: the 315-row dataset, 219 / 47 / 48 train / validation / test rows, 10 epochs, batch size 8, learning rate
2e-5 ([configs](configs/)). Each run was started with `python src/train.py --config configs/<name>.json`. The data
copies were removed from this folder, so the runs can't be repeated from here as they are.

The clinical model won, which is why the classifier uses Bio_ClinicalBERT.

These are not the final numbers. The dataset has many near-duplicate rows (the same symptom list with one symptom
dropped). This split put such twins on both sides of the train/test line, so the scores above are
optimistic. The classifier's pipeline removes near-duplicates before splitting and reports lower but honest numbers. See
[docs/ml.md](../../docs/ml.md#evaluation).

Only code, configs, logs, metrics and curves are kept here. Model weights and the data copies were left out.
