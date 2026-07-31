#!/usr/bin/env bash
# Exercises every auth boundary against a deployed Sync Core. Run after a deploy:
#   BASE_URL=https://your-worker.workers.dev bash scripts/smoke.sh
# It creates throwaway families; clear them from D1 afterwards if you care.
set -uo pipefail
U=${BASE_URL:-https://the-parent-app-sync.hoboware.workers.dev}
jqf() { python3 -c "import sys,json; print(json.load(sys.stdin)['$1'])"; }
ck() { printf '%-52s %s\n' "$1" "$2"; }

F=$(curl -s -X POST "$U/families")
FID=$(printf '%s' "$F" | jqf familyId) || { echo "createFamily failed: $F"; exit 1; }
OT=$(printf '%s' "$F" | jqf ownerToken)
ck "POST /families" "201 familyId=${FID:0:8}..."

ck "GET /families/:id (owner, want 200)" "$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $OT" "$U/families/$FID")"
ck "GET /families/:id (wrong token, want 401)" "$(curl -s -o /dev/null -w '%{http_code}' -H 'Authorization: Bearer nope' "$U/families/$FID")"
ck "GET /families/nope (want 404)" "$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $OT" "$U/families/nope")"

P=$(curl -s -X POST -H "Authorization: Bearer $OT" "$U/families/$FID/devices")
DT=$(printf '%s' "$P" | jqf deviceToken) || { echo "pair failed: $P"; exit 1; }
SE=$(printf '%s' "$P" | jqf syncEndpoint)
ck "POST /families/:id/devices" "201 syncEndpoint=$SE"

ck "GET bundle (paired, none pushed yet)" "$(curl -s -H "Authorization: Bearer $DT" "$U/families/$FID/bundle")"
ck "GET bundle (bogus device, want 403)" "$(curl -s -o /dev/null -w '%{http_code}' -H 'Authorization: Bearer bogus' "$U/families/$FID/bundle")"

BODY='{"signedBundle":{"bundle":{"version":1,"familyId":"'$FID'","issuedAtMs":1,"entries":[]},"signature":"sig"}}'
ck "PUT bundle (owner, want 204)" "$(curl -s -o /dev/null -w '%{http_code}' -X PUT -H "Authorization: Bearer $OT" -H 'content-type: application/json' -d "$BODY" "$U/families/$FID/bundle")"
ck "PUT bundle (device token, want 401)" "$(curl -s -o /dev/null -w '%{http_code}' -X PUT -H "Authorization: Bearer $DT" -H 'content-type: application/json' -d "$BODY" "$U/families/$FID/bundle")"
ck "GET bundle after push (paired)" "$(curl -s -H "Authorization: Bearer $DT" "$U/families/$FID/bundle" | head -c 90)"

ck "DELETE device (owner, want 204)" "$(curl -s -o /dev/null -w '%{http_code}' -X DELETE -H "Authorization: Bearer $OT" "$U/families/$FID/devices/$DT")"
ck "GET bundle after revoke (want 403)" "$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $DT" "$U/families/$FID/bundle")"
