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
> This is a learning project. The model was trained on 171 short symptom lists and has not been clinically
> validated. Its answer is a suggestion for a demo, not medical advice.

## Contents

- [System map](#system-map)
- [A patient's path through the system](#a-patients-path-through-the-system)
- [Part 1: the symptom classifier](#part-1-the-symptom-classifier)
- [Part 2: the Botpress conversation layer](#part-2-the-botpress-conversation-layer)
- [Part 3: the booking app](#part-3-the-booking-app)
- [Running it locally](#running-it-locally)
- [Tests and CI](#tests-and-ci)
- [Repository layout](#repository-layout)
- [Limitations](#limitations)
- [Project history](#project-history)

## System map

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

## Part 1: the symptom classifier

The task is multi-class text classification: a short symptom description in, one of ten departments out
(Cardiology, Dermatology, ENT, Endocrinology, Gastroenterology, General Medicine, Hematology, Neurology,
Orthopedics, Pulmonology).

### Pipeline

Each step is a script, run in this order. Every output is either a file the next step reads or a report.

![ML pipeline](docs/diagrams/ml-pipeline.png)

The model weights (about 400 MB) and the processed splits are not committed; the scripts recreate them. The
results they produced are committed in [`symptom_classifier/reports/`](symptom_classifier/reports/).

### Data

The data comes from the [SymbiPredict dataset](https://doi.org/10.17632/dv5z3v2xyd.1) (Mendeley Data, CC BY 4.0,
DOI 10.17632/dv5z3v2xyd.1): 4,961 records, each with 132 yes/no symptom flags and one of 41 diseases. For this
project its symptoms were rewritten as text and each disease was mapped to the department that treats it.

`data/raw/symptoms.csv` has 315 rows, each a comma-separated symptom list and a department, for example
`"itching, skin rash, nodal skin eruptions", Dermatology`. `data_preprocessing.py` prepares it:

| Step | What happens | Rows left |
|---|---|---|
| Clean | Lower-case and trim the text, fix stray spaces in labels, drop empty rows | 314 |
| Scope | Drop Radiology (a service other departments order, not one patients pick) and Pediatrics (depends on age, which the text doesn't contain) | 267 |
| De-duplicate | Within each department, group rows whose symptom sets overlap by Jaccard similarity ≥ 0.7 and keep the most complete one | 171 |
| Split | Stratified 70 / 15 / 15 split, seed 42 | 119 / 26 / 26 |

The de-duplication step matters most. Many rows were the same list with one symptom dropped, so a random split put
near-copies on both sides, and the test score measured memory. After this step no validation or test row has a
same-department training row with Jaccard similarity ≥ 0.7.

![Rows per department before and after cleaning](symptom_classifier/reports/figures/class_distribution.png)

### Choosing a model

The model was chosen by experiment. In 2025 three pre-trained models were fine-tuned with the same recipe
([`experiments/model-comparison-2025/`](experiments/model-comparison-2025/)). That split still had the near-duplicate
leak, so its numbers are optimistic, but the ranking held:

| Model | Pre-trained on | Test accuracy (2025 split) |
|---|---|---|
| `bert-base-uncased` | Books and Wikipedia | 58.3 % |
| `distilbert-base-uncased` | Distilled from BERT-base | 66.7 % |
| `emilyalsentzer/Bio_ClinicalBERT` | Biomedical papers, then MIMIC-III clinical notes | 70.8 % |

On the cleaned data, Bio_ClinicalBERT was then compared with a classic baseline trained on the same rows: TF-IDF
features over words and word pairs, fed to logistic regression (`src/baseline.py`).

![Test accuracy by model](symptom_classifier/reports/figures/model_comparison.png)

Bio_ClinicalBERT wins because it starts with medical vocabulary. With 119 training rows, the baseline can only match
words it has seen, while ClinicalBERT already places "breathlessness" near "dyspnoea" and "polyuria" near endocrine
problems.

How the model turns text into a department:

![How the model turns text into a department](docs/diagrams/model-arch.png)

Fine-tuning trains the new head from scratch and updates the encoder's weights as well.

### Training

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

![Training curves](symptom_classifier/reports/figures/training_curves.png)

The epoch-by-epoch numbers are in
[`reports/training_history.csv`](symptom_classifier/reports/training_history.csv), and each run writes one line per
epoch to `models/clinicalbert_finetuned/logs/training.log`:

```text
Epoch 16.0  val_loss 1.0449  val_acc 0.6538  val_f1 0.6284
Epoch 17.0  val_loss 0.9741  val_acc 0.6538  val_f1 0.6288
```

### Evaluation

`src/evaluate.py` scores the kept model on the 26 test rows, which played no part in training or in choosing the
checkpoint. `src/report.py` adds the baseline, the plots and [`metrics.json`](symptom_classifier/reports/metrics.json).

| Model (same 26 test rows) | Accuracy | Macro F1 | Right department in top 3 |
|---|---|---|---|
| TF-IDF + logistic regression | 57.7 % | 0.56 | |
| Fine-tuned Bio_ClinicalBERT | 69.2 % (18 / 26) | 0.68 | 92.3 % (24 / 26) |

![Confusion matrix](symptom_classifier/reports/figures/confusion_matrix.png)

Neurology, ENT and Orthopedics get all their test rows right, though that is only 2 or 3 rows each. General Medicine
gets none of its 3 right.
Its rows (fever, fatigue, body ache) overlap with every other department, and the model sends them elsewhere. The
baseline fails on it too.

![Per-department F1](symptom_classifier/reports/figures/per_class_f1.png)

The confidence score is what decides how the bot words its answer, so it was checked against the test set:

| Top confidence | Test rows | Top guess right | Right department in top 3 |
|---|---|---|---|
| ≥ 0.7 | 16 | 13 (81 %) | 15 |
| 0.3 to 0.7 | 10 | 5 (50 %) | 9 |
| < 0.3 | 0 | | |

![Confidence vs correctness](symptom_classifier/reports/figures/confidence_vs_correctness.png)

Above 0.7 the top guess is usually right, so the bot gives one department. Below 0.7 it's a coin flip, but the right
department is almost always in the top three, so the bot shows three options.

With 26 test rows, one row is worth about 4 points of accuracy. The baseline's 5-fold cross-validation
(55.9 % ± 7.4 %) shows how much a score moves between splits, so read the numbers above as rough.

Verdict: on this data the fine-tuned model beats a sensible baseline by about 12 points and is well suited to
suggesting a short list of departments. It isn't reliable enough to give a single answer when its confidence is
below 0.7, and it handles vague, general complaints badly.

### Inference

`src/inference.py` loads the model once and turns the probabilities into an answer with three tiers. The thresholds
come from `HIGH_CONFIDENCE_THRESHOLD` and `LOW_CONFIDENCE_THRESHOLD`.

![From probabilities to an answer](docs/diagrams/inference.png)

### Classifier API

| Endpoint | Purpose |
|---|---|
| `POST /classify` | `{"symptoms": "..."}` → `department`, `confidence`, `fallback`, `source`, `candidates`, `top_predictions` |
| `GET /health` | Whether the model is loaded, its departments and thresholds (no key needed) |
| `GET /docs` | Interactive OpenAPI docs |

When `CLASSIFIER_API_KEY` is set, `/classify` returns 401 unless the request has the matching `X-API-Key` header.
Text outside 5 to 1,000 characters gets a 422, and a missing model gets a 503 that says which script to run.

## Part 2: the Botpress conversation layer

People don't type tidy symptom lists, so the bot asks for the main complaint and other symptoms separately, after an
emergency check. The full workflow, its code and its settings are in [`docs/botpress.md`](docs/botpress.md).

![The Botpress conversation](docs/diagrams/botpress-flow.png)

### How Botpress reaches a model on a laptop

Botpress runs in the cloud and the classifier runs on this machine. A free Cloudflare quick tunnel
(`symptom_classifier/tunnel.sh`) gives the classifier a public HTTPS address without opening any ports, and the
API key stops anyone else who finds the address from using it.

![How Botpress reaches the model through the tunnel](docs/diagrams/tunnel.png)

This is a demo with no budget, so it uses the quick tunnel instead of paid hosting or a domain. The catch is that
the address changes every time the tunnel starts, for example after a reboot. Each time:

1. Start the classifier, then run `./tunnel.sh` in `symptom_classifier/`. It prints the new address and saves it in
   `.tunnel-url`.
2. Wait about a minute, then check that `<address>/health` answers.
3. In Botpress, paste the address into the `CLASSIFIER_URL` configuration variable, save the Execute Code card again
   and publish.

The API key stays the same, so it only has to be entered once.

## Part 3: the booking app

| Role | Site | What they can do |
|---|---|---|
| Visitor | Patient site | Browse departments and doctors, chat with the assistant, register |
| Patient | Patient site, `/dashboard` | Book, reschedule and cancel appointments, edit their profile, read notifications |
| Doctor | Staff site | See their appointments, mark them completed, set working hours, block slots |
| Admin | Staff site | Manage departments, doctors and patients, see all appointments and statistics, notify doctors |

| Book page opened from the chat link | Admin dashboard |
|---|---|
| ![Book page with Cardiology pre-selected](docs/images/book-deeplink.png) | ![Admin dashboard](docs/images/admin-dashboard.png) |

### Backend

![Inside the booking API](docs/diagrams/backend.png)

![Booking data model](docs/diagrams/data-model.png)

MongoDB fits because most records are self-contained documents. An appointment keeps a snapshot of the patient and
doctor (`userData`, `docData`), so old appointments still read correctly after a profile changes.

How booking works:

- Free slots are computed on request from the doctor's working hours, in 30-minute steps for the next 14 days,
  minus blocked slots and slots with a booked appointment.
- A unique index on `(docId, slot)` that only counts booked appointments stops double booking, even when two
  patients click at the same moment. A cancelled slot can be booked again.
- The price is the doctor's fee, read by the server. Whatever amount the browser sends is ignored.

![Appointment status](docs/diagrams/states.png)

### Sign-in

Patients register with email verification and get a 7-day token. Staff use one form without choosing a role:
`POST /api/auth/login` checks the admin accounts, then the doctor accounts, and the site opens the matching portal.
Unknown emails and wrong passwords get the same message and take the same time, so the form doesn't reveal which
emails exist. Staff tokens last 8 hours.

Every token carries a role, and each route group checks it, so a patient token can't call doctor or admin routes. A
doctor can edit their own profile but not their email, department or earnings, and the public doctor list leaves out
emails, earnings and slot data.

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

# 4. Optional: expose the classifier to Botpress (see Part 2)
../symptom_classifier/tunnel.sh
```

Then create the first admin with `POST /api/admin/register` (it only works while no admin exists), sign in to the
staff site, and add departments named exactly like the classifier's labels ("Cardiology", "ENT", ...) so the chat
links find them. Without SMTP settings, the verification link is printed in the API log.

## Tests and CI

```bash
cd symptom_classifier
pip install -r requirements-dev.txt
python -m pytest -q     # 27 tests, no trained model needed
```

The tests mock the model's probabilities, so they cover the three-tier rule, the keyword fallback, input
validation, the API key and the preprocessing functions without the 400 MB weights. GitHub Actions runs them on
every push, together with ESLint and a production build for both sites and a syntax check of the API.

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
│   ├── botpress.md              chat assistant workflow and settings
│   ├── diagrams/                Excalidraw diagrams (.excalidraw sources and PNG exports)
│   └── images/                  screenshots
└── .github/workflows/ci.yml
```

## Limitations

- Only 171 rows after cleaning (119 for training), all tidy symptom lists. Real patients write differently, so expect lower accuracy on
  free text.
- No age, sex or medical history, and no urgency detection beyond the bot's fixed emergency question.
- General Medicine, the department for vague complaints, is the one the model gets wrong.
- Department names must match between the classifier and the booking app.
- Not production-ready: CORS is open, there is no rate limiting, tokens are kept in `localStorage`, and the quick
  tunnel address changes on restart.

Possible next steps: more and messier training data, calibrating the confidence (temperature scaling) and tuning
the thresholds on validation data, and cross-validating the fine-tuned model on a GPU.

## Project history

- 2024: dataset, ClinicalBERT fine-tuning, FastAPI service, Botpress assistant, then the booking app.
- 2025: compared BERT-base, DistilBERT and ClinicalBERT; moved settings into environment variables.
- 2026: removed near-duplicates (fixing a leaky split) and retrained with early stopping; added the baseline,
  reports and tests; protected the API with a key and connected Botpress through a tunnel; linked the chat to the
  booking page; fixed booking bugs (double booking, prices from the browser, open notification routes).

Released under the [MIT License](LICENSE).
