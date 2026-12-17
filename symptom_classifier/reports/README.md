# Reports

Evaluation results for the fine-tuned ClinicalBERT classifier and the TF-IDF baseline, all on the same 26-row test set. Regenerate everything with:

```bash
python src/report.py   # needs the trained model and data/processed/ (see ../README.md)
```

| File | What it shows |
|---|---|
| `metrics.json` | Accuracy, macro F1 and weighted F1 for both models, top-3 accuracy, best epoch, dataset sizes at each step, thresholds, and how often each confidence tier is right |
| `classification_report.txt` | Per-department precision, recall and F1 of ClinicalBERT |
| `baseline_report.txt` | The same for TF-IDF + logistic regression |
| `training_history.csv` | Per epoch: validation loss, accuracy and weighted F1, training loss where logged, and the kept epoch |
| `figures/class_distribution.png` | Rows per department in the raw file and after cleaning and near-duplicate removal |
| `figures/training_curves.png` | Training and validation loss, validation accuracy and F1 per epoch, with the kept (best) epoch marked |
| `figures/confusion_matrix.png` | ClinicalBERT's test predictions against the true departments (counts) |
| `figures/per_class_f1.png` | Per-department F1, ClinicalBERT vs the baseline, with test support per department |
| `figures/model_comparison.png` | Test accuracy of the baseline, the model comparison runs (split with near-copies, hatched) and the final ClinicalBERT |
| `figures/confidence_vs_correctness.png` | Top-1 confidence of each test prediction, split by right and wrong, with the 0.3 and 0.7 thresholds |

With 26 test rows, one row is about 4 accuracy points, so treat small differences as noise.
