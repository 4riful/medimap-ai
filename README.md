# MediMap AI

[![CI](https://github.com/4riful/medimap-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/4riful/medimap-ai/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.10%2B-blue)
![Node](https://img.shields.io/badge/node-20-green)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)

A patient describes how they feel to a chat assistant. A fine-tuned Bio_ClinicalBERT model suggests which hospital
department should see them, and the patient books a doctor in that department on the same website.

The system has three components that run as separate services:

- `symptom_classifier/`: the ML model, its training pipeline and a FastAPI inference service
- a Botpress chat assistant that collects the symptoms and calls the classifier
- `booking/`: a React patient site, a React staff site for admins and doctors, an Express API and MongoDB

![Chat assistant suggesting Cardiology on the patient site](docs/images/chat.png)

> [!WARNING]
> This is a learning project. The dataset is 171 short symptom lists (119 used for training), and the model has
> not been clinically validated. Its answer is a suggestion for a demo, not medical advice.

## Contents

- [System architecture](#system-architecture)
- [End-to-end user flow](#end-to-end-user-flow)
- [Model performance summary](#model-performance-summary)
- [Local setup](#local-setup)
- [Repository structure](#repository-structure)
- [Limitations](#limitations)

Detailed documentation:

- [Symptom classifier: methodology and results](docs/ml.md)
- [Botpress chat assistant](docs/botpress.md)
- [Booking application](docs/booking.md)
- [Model comparison experiment](experiments/model-comparison/)

## System architecture

![System architecture](docs/diagrams/system-map.png)

- Classifier (`symptom_classifier/`, port 8000): Python, PyTorch, Hugging Face Transformers, scikit-learn and
  FastAPI. It holds the training pipeline and serves the model.
- Chat assistant (Botpress Cloud): a Botpress workflow with one Execute Code card that calls the classifier.
- Booking API (`booking/backend/`, port 4000): Node.js, Express, Mongoose, JWT, bcrypt, Cloudinary and
  Nodemailer.
- Patient site (`booking/frontend/`, port 5173): React 18, Vite, Tailwind CSS and `@botpress/webchat`.
- Staff site (`booking/admin-frontend/`, port 5174): React 18, Vite, Tailwind CSS, FullCalendar and Chart.js.

The booking app never calls the classifier. Botpress calls it through a Cloudflare tunnel, and the patient reaches
the booking app through the link in the bot's reply.

## End-to-end user flow

![End-to-end user flow](docs/diagrams/journey.png)

The bot's reply links to the booking page with the department already chosen. A patient who isn't signed in is sent
to the sign-in page and then back to the same link.

## Model performance summary

The classifier takes a short symptom description and returns one of ten departments. It is a fine-tuned
Bio_ClinicalBERT, chosen over BERT-base and DistilBERT. The data is derived from
[SymbiPredict](https://doi.org/10.17632/dv5z3v2xyd.1) (CC BY 4.0) and has 171 rows after cleaning.

- Test accuracy is 69 %, against 58 % for a TF-IDF and logistic regression baseline.
- The right department is among the model's top three for 92 % of test rows.
- When the model's confidence is at least 0.7 it gives one department. Below that it gives a short list to choose
  from.

The test set has 26 rows, so read these numbers as rough. The full methodology and all figures are in
[docs/ml.md](docs/ml.md).

## Local setup

Requirements: Python 3.10+, Node.js 20, MongoDB (local or Atlas), a Cloudinary account for image uploads, and
`cloudflared` if you want the chat assistant to work.

```bash
# 1. Train the classifier (about 20 minutes on a CPU)
cd symptom_classifier
python3 -m venv venv && source venv/bin/activate
pip install torch --index-url https://download.pytorch.org/whl/cpu    # optional: smaller CPU-only PyTorch
pip install -r requirements.txt
cp .env.example .env                  # set CLASSIFIER_API_KEY
python src/data_preprocessing.py
python src/train.py

# 2. Configure and install the booking app
cd ../booking
cp backend/.env.example backend/.env  # MONGODB_URI, JWT_SECRET, CLOUDINARY_*, optional SMTP_*
cp frontend/.env.example frontend/.env
cp admin-frontend/.env.example admin-frontend/.env
(cd backend && npm install) && (cd frontend && npm install) && (cd admin-frontend && npm install)

# 3. Start the classifier, API and both sites (Ctrl+C stops all four)
./run.sh

# 4. Optional, in a second terminal: expose the classifier to Botpress (see docs/botpress.md)
../symptom_classifier/tunnel.sh
```

Then create the first admin with `POST /api/admin/register` (it only works while no admin exists), sign in to the
staff site, and add departments named exactly like the classifier's labels ("Cardiology", "ENT", ...) so the chat
links find them. Without SMTP settings, the verification link is printed in the API log.

The classifier has 27 tests that run without the trained model (`python -m pytest -q` in `symptom_classifier/`).
GitHub Actions runs them on every pull request and on pushes to main, with ESLint and a production build for both sites and a syntax check of the
API.

## Repository structure

```
├── symptom_classifier/
│   ├── data/raw/symptoms.csv    dataset
│   ├── src/                     preprocessing, baseline, training, evaluation, report, inference
│   ├── tests/                   pytest suite
│   ├── reports/                 metrics, training history and figures (committed)
│   ├── app.py                   FastAPI service
│   └── tunnel.sh                Cloudflare quick tunnel for Botpress
├── booking/
│   ├── backend/                 Express API
│   ├── frontend/                patient site
│   ├── admin-frontend/          staff site (admins and doctors)
│   └── run.sh                   starts all services
├── experiments/
│   └── model-comparison/        BERT vs DistilBERT vs ClinicalBERT
├── docs/
│   ├── ml.md                    classifier: data, training, evaluation, inference
│   ├── botpress.md              chat assistant workflow, settings and the tunnel
│   ├── booking.md               booking app: roles, API, data model
│   ├── diagrams/                Excalidraw diagrams (.excalidraw sources and PNG exports)
│   └── images/                  screenshots
└── .github/workflows/ci.yml
```

## Limitations

- Only 171 rows after cleaning (119 for training), all tidy symptom lists. Real patients write differently, so
  expect lower accuracy on free text.
- No age, sex or medical history, and no urgency detection beyond the bot's fixed emergency question.
- General Medicine, the department for vague complaints, is the one the model gets wrong.

Possible next steps: more and messier training data, calibrating the confidence (temperature scaling) and tuning
the thresholds on validation data, and cross-validating the fine-tuned model on a GPU.

Released under the [MIT License](LICENSE).
