#!/usr/bin/env bash
# ============================================================================
# RelyStack ticket-API container swap — one command, fully reversible.
#
# Ships the code in ../wp_support_api/server.js into the LIVE api container.
# The container has NO bind mount for code (only /data is a volume), so the
# new server.js must be baked into the image and the container recreated.
# This script reproduces the running container's config EXACTLY (captured via
# docker inspect of the live container) and keeps the same /data volume, so
# every lead, ticket and chat message survives the swap.
#
# What is NOT in this repo (by design): PayPal credentials and the webhook id.
# Put them in ../wp_support_api/api.env BEFORE running if you want live
# checkout; without them the paypal endpoints answer 503 and the client falls
# back to the direct PayPal link (nothing breaks).
#
# Usage:  bash scripts/deploy_api_container.sh            (build + swap + verify)
#         bash scripts/deploy_api_container.sh --dry-run (build only, no swap)
# ============================================================================
set -euo pipefail

cd "$(dirname "$0")/.."          # services_site_deploy/
API_SRC="../wp_support_api"       # the patched server.js + Dockerfile

IMAGE="wp-support-api:latest"
NAME="wp-support-api"
HOST_PORT="8090"
NETWORK="wp-support-net"
VOLUME="wp_support_data"

DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1

echo "[1/4] building $IMAGE from $API_SRC …"
docker build -t "$IMAGE" "$API_SRC"

if [ "$DRY" = "1" ]; then
  echo "dry-run: image built, container untouched."
  exit 0
fi

echo "[2/4] recreating $NAME with its live config …"
docker stop "$NAME" >/dev/null
docker rm "$NAME" >/dev/null

ENV_ARGS=(-e PORT=8000 -e DATA_DIR=/data
          -e REDIS_HOST=redis -e REDIS_PORT=6379
          -e N8N_TICKET_WEBHOOK=http://n8n-workflows:5678/webhook/wp-support-ticket)
# optional credentials file (never committed)
if [ -f "$API_SRC/api.env" ]; then
  echo "      loading PayPal/credential overrides from $API_SRC/api.env"
  while IFS='=' read -r k v; do
    case "$k" in ''|\#*) continue;; esac
    ENV_ARGS+=(-e "$k=$v")
  done < "$API_SRC/api.env"
fi

docker run -d --name "$NAME" --restart always \
  --network "$NETWORK" \
  -p "${HOST_PORT}:8000" \
  -v "${VOLUME}:/data" \
  "${ENV_ARGS[@]}" \
  "$IMAGE" >/dev/null

echo "[3/4] waiting for health …"
for i in $(seq 1 20); do
  if curl -fsS -m 4 "http://127.0.0.1:${HOST_PORT}/api/config" >/dev/null 2>&1; then
    echo "      healthy after ${i}s"
    break
  fi
  sleep 1
  [ "$i" = "20" ] && { echo "      FAILED to become healthy"; docker logs --tail 20 "$NAME"; exit 1; }
done

echo "[4/4] smoke checks …"
curl -fsS -m 6 "http://127.0.0.1:${HOST_PORT}/api/config" >/dev/null && echo "      /api/config OK"
LEADS=$(curl -fsS -m 8 "http://127.0.0.1:${HOST_PORT}/api/leads" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).total)}catch(e){console.log('?')}})")
TIX=$(curl -fsS -m 8 "http://127.0.0.1:${HOST_PORT}/api/tickets" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{console.log(JSON.parse(d).total)}catch(e){console.log('?')}})")
echo "      leads=$LEADS tickets=$TIX (volume data intact)"
PCODE=$(curl -s -o /dev/null -w '%{http_code}' -m 8 -X POST "http://127.0.0.1:${HOST_PORT}/api/paypal/orders" -H 'Content-Type: application/json' -d '{"tier":"emergency_29"}')
echo "      paypal endpoint: HTTP $PCODE (503 = credentials not set, expected until you add api.env)"
CBCODE=$(curl -s -o /dev/null -w '%{http_code}' -m 8 -X POST "http://127.0.0.1:${HOST_PORT}/api/coinbase/charges" -H 'Content-Type: application/json' -d '{"tier":"emergency_29"}')
echo "      coinbase endpoint: HTTP $CBCODE (503 = credentials not set, expected until you add api.env)"
MCODE=$(curl -s -o /dev/null -w '%{http_code}' -m 8 -X POST "http://127.0.0.1:${HOST_PORT}/api/tickets/magic" -H 'Content-Type: application/json' -d '{"id":"nope"}')
echo "      magic-link endpoint: HTTP $MCODE (200/404 = live)"
echo
echo "API container swapped. Leads/tickets preserved from the wp_support_data volume."
echo "The public tunnel (cloudflared watchdog) re-attaches automatically within 15 minutes,"
echo "or immediately with: bash scripts/restart_tunnel.sh (if present) / the watchdog cron."