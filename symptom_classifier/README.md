# Symptom classifier

Fine-tunes [Bio_ClinicalBERT](https://huggingface.co/emilyalsentzer/Bio_ClinicalBERT) to map a free-text symptom
description to one of ten hospital departments, and serves it with FastAPI. It is part of
[MediMap AI](../README.md). The root README explains the dataset, model choice, training and evaluation in depth.

| Model (same 26-row test set) | Accuracy | Macro F1 |
|---|---|---|
| TF-IDF + logistic regression (baseline) | 57.7 % | 0.56 |
| **Bio_ClinicalBERT, fine-tuned** | **69.2 %** | **0.68** |

The right department is in the model's top three for 92 % of test rows. All numbers, curves and plots are in
[`reports/`](reports/).

## Pipeline

```bash
python3 -m venv venv && source venv/bin/activate
pip install torch --index-url https://download.pytorch.org/whl/cpu   # optional: CPU-only PyTorch
pip install -r requirements.txt -r requirements-dev.txt

python src/data_preprocessing.py   # data/raw/symptoms.csv -> data/processed/{train,val,test}.csv
python src/baseline.py             # TF-IDF + logistic regression reference
python src/train.py                # fine-tune (≈20 min on CPU) -> models/clinicalbert_finetuned/
python src/evaluate.py             # test-set report
python src/report.py               # reports/: metrics.json, training_history.csv, figures
python -m pytest -q                # 27 tests, no trained model needed
```

The trained model (≈400 MB) and the processed splits are not in git. The steps above recreate them.

## API

```bash
uvicorn app:app --port 8000
curl -X POST localhost:8000/classify -H "Content-Type: application/json" \
     -H "X-API-Key: $CLASSIFIER_API_KEY" -d '{"symptoms": "chest pain, breathlessness, sweating"}'
```

| Endpoint | Purpose |
|---|---|
| `POST /classify` | `{"symptoms": "..."}` (5 to 1,000 characters) → `department`, `confidence`, `fallback`, `source`, `candidates`, `top_predictions` |
| `GET /health` | Whether the model is loaded, plus its departments and thresholds (public) |
| `GET /docs` | Interactive OpenAPI docs |

If `CLASSIFIER_API_KEY` is set in `.env`, `/classify` needs it in the `X-API-Key` header. Set it before
exposing the API.

## Exposing it to Botpress

`./tunnel.sh` opens a free Cloudflare quick tunnel to port 8000 and prints a `https://….trycloudflare.com`
address. It refuses to start without an API key. The address changes every time the tunnel starts, so after each
restart paste the new one into the bot's `CLASSIFIER_URL` configuration variable in Botpress. See
[Part 2 of the root README](../README.md#part-2-the-botpress-conversation-layer).

## Layout

```
src/
  config.py              settings (all overridable through .env)
  data_preprocessing.py  clean, drop out-of-scope departments, remove near-duplicates, split
  baseline.py            TF-IDF + logistic regression
  train.py               Hugging Face Trainer with early stopping
  evaluate.py            test-set metrics
  report.py              reports/ (metrics, history, figures)
  inference.py           model loading and the three-tier decision rule
  fallback.py            keyword rules for when the model is unsure
tests/                   pytest suite (decision rule, API, preprocessing)
reports/                 committed evaluation results
data/raw/symptoms.csv    the dataset (315 rows, derived from SymbiPredict, CC BY 4.0)
app.py                   FastAPI service
tunnel.sh                Cloudflare quick tunnel for Botpress
```
