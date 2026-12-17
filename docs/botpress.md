# Botpress chat assistant

[Back to the overview](../README.md)

Contents: [Integration architecture](#integration-architecture) · [Conversation flow](#conversation-flow) ·
[Classifier integration](#classifier-integration-execute-code-card) · [Configuration](#configuration) ·
[Tunnel setup](#tunnel-setup-connecting-botpress-cloud-to-the-local-classifier) ·
[Troubleshooting](#troubleshooting) · [Test conversations](#test-conversations) ·
[Known limitations](#known-limitations)

The chat assistant is a Botpress Cloud bot (named HealthAssistant in the Botpress account). It asks the patient
three questions, sends the answers to the classifier API, and replies with a department and a link to book a doctor
there. Botpress hosts the bot, so its workflow lives in the Botpress account; this page records how it is built.

## Integration architecture

Botpress is not part of the booking code. The patient site only embeds its chat window, and the bot itself runs in
Botpress Cloud. The bot reaches the classifier on the local machine through a Cloudflare tunnel.

![Botpress integration architecture](diagrams/botpress-integration.png)

1. The patient site's home page renders the `@botpress/webchat` React component
   (`booking/frontend/src/components/public/ChatWidget.jsx`). The component connects the patient's browser straight
   to Botpress Cloud, using the bot's client ID from `VITE_BOTPRESS_CLIENT_ID`. Without that variable the chat is
   hidden.
2. Botpress Cloud runs the workflow. When the questions are answered it reaches the Execute Code card.
3. The card sends `POST /classify` with the `X-API-Key` header to the public address in `CLASSIFIER_URL`.
4. Cloudflare passes the request down the tunnel to `cloudflared` on the local machine.
5. `cloudflared` forwards it to the classifier on `localhost:8000`, which checks the key and answers.
6. The answer goes back the same way. The card turns it into a reply with a booking link, and Botpress shows it in
   the webchat.
7. The patient clicks the link. It opens the Book page of the patient site, which talks to the booking API. The
   booking API never talks to Botpress or to the classifier.

## Conversation flow

People don't type tidy symptom lists, so the bot asks for the main complaint and the other symptoms separately,
after an emergency check.

![Botpress conversation flow](diagrams/botpress-flow.png)

## Conversation flow

1. `Greeting_Node` says the bot is a demo and not a diagnosis, then asks a Yes/No emergency question: severe chest
   pain, severe difficulty breathing, fainting, signs of a stroke, or heavy bleeding.
2. `Standard1`, on Yes: "Please call your local emergency number or go to the nearest emergency department now."
   The conversation ends.
3. `Symptom_Collection_Node`, on No: three free-text questions, saved to `mainComplaint`, `otherSymptoms` and
   `duration`.
4. `API_call_to_symtomps_classifier` is an Execute Code card that calls `POST /classify` and writes the reply.
5. `Result-to-User` shows the reply, then asks "Would you like to describe something else?"
6. `Standard2`, on Yes: clears the answers and goes back to the questions.
7. `Standard3`, on No: "Take care!" and the conversation ends.

The three questions:

1. What is bothering you most? Describe it in your own words.
2. Any other symptoms? (for example fever, cough, rash, pain somewhere). Say 'none' if not.
3. How long has this been going on? (for example: today, a few days, about a week, longer)

The department always comes from the API response. No LLM picks or rewords it.

## Classifier integration (Execute Code card)

```js
const clean = s => (s || '').toString().trim()
const isNone = s => /^(no|none|nothing|nope|n\/a)\.?$/i.test(clean(s))
const parts = [clean(workflow.mainComplaint)]
if (clean(workflow.otherSymptoms) && !isNone(workflow.otherSymptoms)) parts.push(clean(workflow.otherSymptoms))
// The duration is not sent: the model was trained on symptom lists, and extra words lower its accuracy
workflow.symptomText = parts.filter(Boolean).join(', ').slice(0, 1000)

const base = (env.BOOKING_URL || '').replace(/\/+$/, '')
const link = dep => `[See ${dep} doctors](${base}/dashboard/book?department=${encodeURIComponent(dep)})`
const pct = c => `${Math.round((c || 0) * 100)}%`

try {
  const { data } = await axios.post(
    `${env.CLASSIFIER_URL.replace(/\/+$/, '')}/classify`,
    { symptoms: workflow.symptomText.length >= 5 ? workflow.symptomText : `${workflow.symptomText} symptoms` },
    { headers: { 'Content-Type': 'application/json', 'X-API-Key': env.CLASSIFIER_API_KEY }, timeout: 20000 }
  )
  workflow.classifierOk = true
  if (data.source === 'keywords') {
    workflow.reply = `This is only a rough guess, but **${data.department}** may be a good place to start.\n\n${link(data.department)}`
  } else if (!data.fallback && data.department) {
    workflow.reply = `Based on what you told me, **${data.department}** looks like the right department (${pct(data.confidence)} confidence).\n\n${link(data.department)}`
  } else {
    const list = (data.top_predictions || []).map((p, i) => `${i + 1}. **${p.department}** (${pct(p.confidence)}): ${link(p.department)}`).join('\n')
    workflow.reply = `I'm not sure, but these departments might fit (most likely first):\n\n${list}\n\nIf none feels right, **General Medicine** is a safe place to start.`
  }
} catch (err) {
  workflow.classifierOk = false
  workflow.reply = `Sorry, I can't suggest a department right now. You can still choose one yourself here: [Book an appointment](${base}/dashboard/book)`
  console.log('classifier error', err.response?.status, err.message)
}
workflow.reply += `\n\n_This is an automated suggestion from a demo model, not medical advice._`
```

How the reply is worded:

- `source: "model"` and `fallback: false` (top confidence of 0.7 or more): one department with its confidence.
- `fallback: true`: "I'm not sure", the top three departments with percentages, and General Medicine as a safe
  start.
- `source: "keywords"`: one department as a rough guess, with no percentage.
- Error or timeout: an apology and a link to the booking page.

`Standard2` resets the answers before the loop:

```js
workflow.mainComplaint = ''
workflow.otherSymptoms = ''
workflow.duration = ''
workflow.symptomText = ''
workflow.reply = ''
```

Why the duration is left out: in testing, "itchy red patches on my arms" gave Dermatology at 79 %, but
"itchy red patches on my arms, for a week" dropped it to 60 % and the bot answered "not sure". The question is still
asked because it makes the conversation feel natural.

## Configuration

Configuration variables:

- `CLASSIFIER_URL`: the `https://….trycloudflare.com` address printed by `symptom_classifier/tunnel.sh`, with no
  trailing slash.
- `CLASSIFIER_API_KEY`: the `CLASSIFIER_API_KEY` from `symptom_classifier/.env`. Type it into Botpress yourself and
  never commit it.
- `BOOKING_URL`: `http://localhost:5173`.

Workflow variables: `mainComplaint`, `otherSymptoms`, `duration`, `symptomText`, `reply` (strings) and
`classifierOk` (boolean). The Node Repetition Limit is raised from 3 to 10 so a patient can go round the
"describe something else" loop several times. The bot is published on the Webchat channel, and the patient site
embeds it with `@botpress/webchat` using `VITE_BOTPRESS_CLIENT_ID`.

## Tunnel setup: connecting Botpress Cloud to the local classifier

Botpress runs in the cloud and cannot see `localhost`. The classifier needs a public HTTPS address, and a free
Cloudflare quick tunnel provides one.

![Cloudflare quick tunnel: setup and request path](diagrams/tunnel.png)

How the forwarding works:

- `tunnel.sh` starts `cloudflared` on the local machine. It refuses to start unless the classifier is running and
  `CLASSIFIER_API_KEY` is set.
- `cloudflared` opens an outbound connection to Cloudflare and keeps it open. No port is opened on the local
  machine or the router.
- Cloudflare assigns a random public address, `https://<random>.trycloudflare.com`. `tunnel.sh` prints it and
  saves it in `.tunnel-url`.
- A request to that address arrives at Cloudflare, travels down the open connection to `cloudflared`, and is
  forwarded to `http://localhost:8000`. The response returns the same way.
- Anyone who learns the address can reach the API, so `/classify` requires the `X-API-Key` header.

This is a demo with no budget, so it uses the free quick tunnel and no paid hosting or domain. The cost is that the
address changes every time the tunnel starts, for example after a reboot. After each restart:

1. Start the classifier, then run `./tunnel.sh` in `symptom_classifier/`. It prints the new address and saves it in
   `.tunnel-url`.
2. Wait about a minute, then check that `<address>/health` answers.
3. In Botpress, paste the address into the `CLASSIFIER_URL` configuration variable.
4. Open the Execute Code card and save it again, then publish. Without this step the bot keeps calling the old
   address.

The API key stays the same, so it only has to be entered once.

## Troubleshooting

Failed calls show up in the Studio logs as `classifier error <status>`.

- `classifier error 401`: `CLASSIFIER_API_KEY` is missing or wrong.
- `classifier error 404` or 530: `CLASSIFIER_URL` still points at an old tunnel address.
- `classifier error 422`: the text is shorter than 5 or longer than 1,000 characters.
- `classifier error 503`: the classifier is running without a trained model.
- Timeout or connection error: the classifier or the tunnel is not running.

## Test conversations

- "chest pain and breathlessness when I walk", then "sweating": Cardiology, 84 % confidence.
- "itchy red patches on my arms", then "none": Dermatology, 79 % confidence.
- "I feel tired", then "none": not sure, with three departments to choose from.
- Emergency question answered Yes: the emergency message, then the conversation ends.

The Cardiology conversation was run on the published bot. The Dermatology and "I feel tired" cases were checked by
running the card's code against the classifier API outside Botpress.

## Known limitations

- The booking links point to `localhost:5173`, so they only work on the machine running the website.
- If the bot can't read a Yes/No answer, the emergency question falls through to the symptom questions.
