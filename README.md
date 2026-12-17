# MediMap AI

[![CI](https://github.com/4riful/medimap-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/4riful/medimap-ai/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.10%2B-blue)
![Node](https://img.shields.io/badge/node-20-green)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)

A patient describes how they feel to a chat assistant. A fine-tuned Bio_ClinicalBERT model suggests which hospital
department should see them, and the patient books a doctor in that department on the same website.

The project has three parts that run as separate services:

- `symptom_classifier/`: the ML model, its training pipeline and a FastAPI inference service
- a Botpress chat assistant that collects the symptoms and calls the classifier
- `booking/`: a React patient site, a React staff site for admins and doctors, an Express API and MongoDB

![Chat assistant suggesting Cardiology on the patient site](docs/images/chat.png)

> [!WARNING]
> This is a learning project. The dataset is 171 short symptom lists (119 used for training), and the model has
> not been clinically validated. Its answer is a suggestion for a demo, not medical advice.

## How the parts connect

![How the parts connect](docs/diagrams/system-map.png)

| Component | Folder | Stack | Port |
|---|---|---|---|
| Classifier and its pipeline | `symptom_classifier/` | Python, PyTorch, Hugging Face Transformers, scikit-learn, FastAPI | 8000 |
| Chat assistant | Botpress Cloud ([setup](docs/botpress.md)) | Botpress workflow with one Execute Code card | |
| Booking API | `booking/backend/` | Node.js, Express, Mongoose, JWT, bcrypt, Cloudinary, Nodemailer | 4000 |
| Patient site | `booking/frontend/` | React 18, Vite, Tailwind CSS, `@botpress/webchat` | 5173 |
| Staff site | `booking/admin-frontend/` | React 18, Vite, Tailwind CSS, FullCalendar, Chart.js | 5174 |
| Model comparison (2025) | `experiments/model-comparison-2025/` | The experiment that picked the model | |

The booking app never calls the classifier. Botpress calls it through the tunnel, and the patient reaches the
booking app through the link in the bot's reply.

## A patient's path through the system

![A patient's path from symptoms to a booked appointment](docs/diagrams/journey.png)

In the first version (2024) the bot ended with "visit our Cardiology department" and the patient had to register
and search for a doctor on their own. Now the reply links to the booking page with the department already chosen,
and a patient who isn't signed in comes back to that page after signing in.

## Results in short

| | |
|---|---|
| Task | A short symptom description in, one of ten departments out |
| Data | 315 rows derived from [SymbiPredict](https://doi.org/10.17632/dv5z3v2xyd.1) (CC BY 4.0), 171 after cleaning |
| Model | Fine-tuned Bio_ClinicalBERT, chosen over BERT-base and DistilBERT |
| Test accuracy | 69 % (TF-IDF baseline: 58 %). The right department is in the top 3 for 92 % |
| How it answers | One department when confidence is at least 0.7, otherwise a short list to choose from |

The test set has 26 rows, so read these numbers as rough. The method and all figures are in
[docs/ml.md](docs/ml.md).

## Documentation

| Page | What it covers |
|---|---|
| [docs/ml.md](docs/ml.md) | The classifier: pipeline, data, model choice, training, evaluation, verdict, inference rule, API |
| [docs/botpress.md](docs/botpress.md) | The chat assistant: conversation, the code that calls the classifier, settings, the tunnel and what to do when its address changes |
| [docs/booking.md](docs/booking.md) | The booking app: roles, how the API is built, data model, booking rules, sign-in |
| [experiments/model-comparison-2025/](experiments/model-comparison-2025/) | The experiment that picked the model |

## Running it locally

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

## Repository layout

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
│   └── model-comparison-2025/   BERT vs DistilBERT vs ClinicalBERT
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

## Project history

- 2024: dataset, ClinicalBERT fine-tuning, FastAPI service, Botpress assistant, then the booking app.
- 2025: compared BERT-base, DistilBERT and ClinicalBERT; moved settings into environment variables.
- 2026: removed near-duplicates (fixing a leaky split) and retrained with early stopping; added the baseline,
  reports and tests; protected the API with a key and connected Botpress through a tunnel; linked the chat to the
  booking page; fixed booking bugs (double booking, prices from the browser, open notification routes).

Released under the [MIT License](LICENSE).
