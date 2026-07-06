#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"

echo "1. Health check"
curl -s "$BASE_URL/health" | jq .

echo "2. Dev login"
LOGIN=$(curl -s -X POST "$BASE_URL/auth/dev-login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@example.com","name":"Demo User"}')
echo "$LOGIN" | jq .
TOKEN=$(echo "$LOGIN" | jq -r .token)

echo "3. Create marker"
MARKER=$(curl -s -X POST "$BASE_URL/markers" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "title":"Тестовая AR-метка",
    "description":"Проверка полного backend-потока",
    "anchorProvider":"LOCAL_TEST",
    "cloudAnchorId":"test-anchor-001",
    "latitude":55.7558,
    "longitude":37.6173,
    "markerType":"CHEST"
  }')
echo "$MARKER" | jq .
SHARE_CODE=$(echo "$MARKER" | jq -r .shareCode)
MARKER_ID=$(echo "$MARKER" | jq -r .id)

echo "4. Resolve by code: $SHARE_CODE"
curl -s "$BASE_URL/markers/by-code/$SHARE_CODE" | jq .

echo "5. Log resolve attempt"
curl -s -X POST "$BASE_URL/markers/$MARKER_ID/resolve-log" \
  -H 'Content-Type: application/json' \
  -d '{"latitude":55.7558,"longitude":37.6173,"success":true}' | jq .

echo "6. List my markers"
curl -s "$BASE_URL/markers/me" \
  -H "Authorization: Bearer $TOKEN" | jq .

echo "Done"
