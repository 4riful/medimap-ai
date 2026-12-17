#!/usr/bin/env bash
# Expose the local classifier API (port 8000) on a public HTTPS address through a Cloudflare
# quick tunnel, so the Botpress bot (which runs in Botpress Cloud) can call POST /classify.
#
#   ./tunnel.sh            # prints https://<random-words>.trycloudflare.com and saves it in .tunnel-url
#
# Notes
# - Needs `cloudflared` (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
#   and the classifier already running:  uvicorn app:app --port 8000
# - A quick tunnel needs no Cloudflare account, but its address CHANGES every time it starts.
#   After a restart, paste the new address into the bot's CLASSIFIER_URL configuration variable.
#   For a permanent address, use a named tunnel on your own domain (see README).
# - Refuses to start unless CLASSIFIER_API_KEY is set in .env, because the address is public.
set -euo pipefail
cd "$(dirname "$0")"

PORT="${API_PORT:-8000}"

if ! command -v cloudflared >/dev/null; then
  echo "cloudflared is not installed. See the link at the top of this script." >&2
  exit 1
fi

key="$(grep -E '^CLASSIFIER_API_KEY=' .env 2>/dev/null | cut -d= -f2- || true)"
if [ -z "$key" ]; then
  echo "Set CLASSIFIER_API_KEY in symptom_classifier/.env first (the tunnel address is public)." >&2
  echo 'Generate one with: python3 -c "import secrets; print(secrets.token_urlsafe(32))"' >&2
  exit 1
fi

if ! curl -fsS "http://localhost:${PORT}/health" >/dev/null; then
  echo "The classifier is not answering on port ${PORT}. Start it first: uvicorn app:app --port ${PORT}" >&2
  exit 1
fi

echo "Opening a Cloudflare quick tunnel to http://localhost:${PORT} ... (Ctrl+C to stop)"
# Show cloudflared's log, and when the public address appears, print it clearly and save it to
# .tunnel-url so it is easy to copy into the bot's CLASSIFIER_URL configuration variable.
cloudflared tunnel --no-autoupdate --url "http://localhost:${PORT}" 2>&1 | while IFS= read -r line; do
  printf '%s\n' "$line"
  if [[ "$line" =~ (https://[a-z0-9-]+\.trycloudflare\.com) ]]; then
    url="${BASH_REMATCH[1]}"
    printf '%s\n' "$url" > .tunnel-url
    printf '\n==================================================================\n'
    printf ' Tunnel address (also saved in symptom_classifier/.tunnel-url):\n   %s\n' "$url"
    printf ' If it changed, set CLASSIFIER_URL to this in Botpress:\n'
    printf '   Bot settings -> Configuration variables -> CLASSIFIER_URL\n'
    printf '==================================================================\n\n'
  fi
done
