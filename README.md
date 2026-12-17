# MediMap AI

[![CI](https://github.com/4riful/medimap-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/4riful/medimap-ai/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.10%2B-blue)
![Node](https://img.shields.io/badge/node-20-green)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)

MediMap AI is a hospital appointment system with symptom-based triage. A patient describes their symptoms to a chat
assistant, a fine-tuned Bio_ClinicalBERT model suggests the hospital department, and the patient books a doctor in
that department on the same website.

What each user can do:

- Patients register with email verification, chat with the assistant, book an appointment from a doctor's free
  slots, reschedule or cancel it, get a reminder the day before, edit their profile and read notifications.
- Doctors see their appointments, mark them completed or cancel them, set their working hours, block slots and
  edit their profile.
- Admins manage departments, doctors and patients, see and cancel any appointment, view statistics and send
  notifications to doctors.

![Chat assistant suggesting Cardiology on the patient site](docs/images/chat.png)

> [!WARNING]
> This is a learning project. The dataset is 171 short symptom lists (119 used for training), and the model has
> not been clinically validated. Its answer is a suggestion for a demo, not medical advice.

## Contents

- [System architecture](#system-architecture)
- [End-to-end user flow](#end-to-end-user-flow)
- [Detailed documentation](#detailed-documentation)
- [Model performance summary](#model-performance-summary)
- [Local setup](#local-setup)
- [Repository structure](#repository-structure)
- [Limitations](#limitations)

## System architecture

![System architecture](docs/diagrams/system-map.png)

- Classifier (`symptom_classifier/`, port 8000): Python, PyTorch, Hugging Face Transformers, scikit-learn and
  FastAPI. It holds the training pipeline and serves the model.
- Chat assistant (Botpress Cloud): a Botpress workflow with one Execute Code card that calls the classifier.
- Booking API (`booking/backend/`, port 4000): Node.js, Express, Mongoose, JWT, bcrypt, Cloudinary and
  Nodemailer.
- Patient site (`booking/frontend/`, port 5173): React 18, Vite, Tailwind CSS and `@botpress/webchat`.
- Staff site (`booking/admin-frontend/`, port 5174): React 18, Vite, Tailwind CSS, FullCalendar and Chart.js.

The five services run separately. The booking app never calls the classifier: the chat window on the patient site
talks to Botpress Cloud, and Botpress calls the classifier through a Cloudflare tunnel. The only thing that ties
the bot's answer to the booking app is the link in its reply, which opens the Book page for that department.

## End-to-end user flow

![End-to-end user flow](docs/diagrams/journey.png)

The flow has one loop: after a reply the bot asks "Describe something else?", and Yes repeats steps 2 to 6. The
link in the reply opens the Book page with the department already chosen. A patient who isn't signed in is sent to the sign-in page and then back to the same
link.

## Detailed documentation

Each part has its own page:

1. [Botpress chat assistant](docs/botpress.md): the layer the patient talks to. Conversation flow, how the webchat
   is embedded in the patient site, and how the bot reaches the classifier through the tunnel.
2. [Booking application](docs/booking.md): the backend and the two websites. User roles, API architecture, data
   model, booking logic and authentication.
3. [Symptom classifier: methodology and results](docs/ml.md): dataset, preprocessing, model selection, training,
   evaluation and inference logic.
4. [Model comparison experiment](experiments/model-comparison/): the BERT, DistilBERT and ClinicalBERT runs behind
   the model selection.
5. [Classifier commands and reports](symptom_classifier/README.md): how to run each pipeline step, with the
   generated metrics and figures in [`reports/`](symptom_classifier/reports/).

## Model performance summary

The classifier takes a short symptom description and returns one of ten departments. It is a fine-tuned
Bio_ClinicalBERT, chosen over BERT-base and DistilBERT. The data is derived from
[SymbiPredict](https://doi.org/10.17632/dv5z3v2xyd.1) (CC BY 4.0) and has 171 rows after cleaning.

- Test accuracy is 69 %, against 58 % for a TF-IDF and logistic regression baseline.
- The right department is among the model's top three for 92 % of test rows.
- The answer depends on the model's confidence. At 0.7 or more the bot names one department. Between 0.3 and 0.7
  it shows the three most likely departments. If no department reaches 0.3, simple keyword rules give one rough
  guess.

The test set has 26 rows, so read these numbers as rough. The full methodology and all figures are in
[docs/ml.md](docs/ml.md).

## Local setup

Requirements: Python 3.10+, Node.js 20, MongoDB (local or Atlas) and a Cloudinary account for image uploads. The
chat assistant is optional. It also needs `cloudflared` and a Botpress Cloud bot built as described in
[docs/botpress.md](docs/botpress.md), with its client ID in `VITE_BOTPRESS_CLIENT_ID` in `frontend/.env`. Without
it the sites work and the chat button is hidden.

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
cp backend/.env.example backend/.env  # MONGODB_URI, JWT_SECRET, TIME_ZONE, CLOUDINARY_*, optional SMTP_*
cp frontend/.env.example frontend/.env
cp admin-frontend/.env.example admin-frontend/.env
(cd backend && npm install) && (cd frontend && npm install) && (cd admin-frontend && npm install)

# 3. Start the classifier, API and both sites (Ctrl+C stops all four)
./run.sh

# 4. Optional, in a second terminal: expose the classifier to Botpress (see docs/botpress.md)
../symptom_classifier/tunnel.sh
```

Then create the first admin. The endpoint only works while no admin exists:

```bash
curl -X POST localhost:4000/api/admin/register -H "Content-Type: application/json" \
     -d '{"name": "Admin", "email": "admin@example.com", "password": "at-least-8-characters"}'
```

Sign in to the staff site at `localhost:5174` and add departments named exactly like the classifier's labels
("Cardiology", "ENT", ...), so that the chat links find them. Then add doctors to those departments. Without SMTP
settings, a new patient's verification link is printed in the API log.

The classifier has 27 tests that run without the trained model (`python -m pytest -q` in `symptom_classifier/`),
and the booking API has 21 tests that use an in-memory MongoDB (`npm test` in `booking/backend/`). GitHub Actions
runs both on every pull request and on pushes to main, with ESLint and a production build for both sites.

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
- The model gets every General Medicine test row wrong. In this dataset that department's rows also look like
  other departments' (for example high blood pressure, which the model sends to Cardiology).

Possible next steps: more and messier training data, calibrating the confidence (temperature scaling) and tuning
the thresholds on validation data, and cross-validating the fine-tuned model on a GPU.

Released under the [MIT License](LICENSE).
