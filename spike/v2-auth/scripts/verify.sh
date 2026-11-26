#!/usr/bin/env bash
# Usage: bash scripts/verify.sh <passwords-file outside the repo> [base-url]
# The passwords file has the same "id=password" lines fed to make-dev-vars.mjs.
# Run against a fresh `wrangler dev`; the lockout test at the end blocks this client IP for BLOCK_SEC.
set -u
PWFILE=$1
BASE=${2:-http://127.0.0.1:8787}
pw() { grep "^$1=" "$PWFILE" | cut -d= -f2- | tr -d '\r'; }
PW_ADMIN=$(pw admin); PW_A=$(pw groupA); PW_B=$(pw groupB)

login() { # prints "<status> <cookie value>"
  local hdr; hdr=$(curl -s -o /dev/null -D - -X POST "$BASE/api/login" -H 'Content-Type: application/json' \
    --data "{\"password\":\"$1\"}")
  echo "$(echo "$hdr" | head -1 | awk '{print $2}') $(echo "$hdr" | grep -i '^set-cookie:' | sed -E 's/.*sl_session=([^;]*).*/\1/')"
}
get() { curl -s -w '  [HTTP %{http_code}]' -H "Cookie: sl_session=$1" "$BASE/api/ledger$2"; echo; }

echo "== 1. static assets contain no ledger data"
curl -s "$BASE/" | grep -cE '회원|30000|60000|groupA|groupB|balance' | sed 's/^/matches in served index.html: /'
grep -rlE '회원|30000|60000|balance' public/ src/ || echo "no ledger strings in public/ or src/"

echo "== 2. no cookie / wrong password"
get "" ""
read -r st _ <<<"$(login 'definitely-wrong')"; echo "wrong password login: HTTP $st"

echo "== 3. group A"
read -r st CA <<<"$(login "$PW_A")"; echo "login A: HTTP $st"
get "$CA" ""
get "$CA" "?group=groupB"

echo "== 4. group B"
read -r st CB <<<"$(login "$PW_B")"; echo "login B: HTTP $st"
get "$CB" ""
get "$CB" "?group=groupA"

echo "== 5. tampered / forged / expired cookies"
SIG=${CA#*.}
B64() { printf '%s' "$1" | base64 -w0 | tr '+/' '-_' | tr -d '='; }
get "$(B64 '{"g":"groupB","exp":9999999999}').$SIG" ""
get "$(B64 '{"g":"*","exp":9999999999}').$SIG" "?group=groupB"
get "garbage" ""
EXPIRED=$(node -e '
const k=require("fs").readFileSync(".dev.vars","utf8").match(/SESSION_KEY=(\w+)/)[1];
const b=Buffer.from(JSON.stringify({g:"groupA",exp:1})).toString("base64url");
console.log(b+"."+require("crypto").createHmac("sha256",Buffer.from(k,"hex")).update(b).digest("base64url"))')
get "$EXPIRED" ""

echo "== 6. admin"
read -r st CADM <<<"$(login "$PW_ADMIN")"; echo "login admin: HTTP $st"
get "$CADM" ""
get "$CADM" "?group=groupA"
get "$CADM" "?group=groupB"

echo "== 7. brute force lockout (same IP)"
for i in 1 2 3 4 5 6 7; do
  code=$(curl -s -o /dev/null -w '%{http_code} retry-after=%header{retry-after}' -X POST "$BASE/api/login" \
    -H 'Content-Type: application/json' --data "{\"password\":\"guess-$i\"}")
  echo "wrong attempt $i: HTTP $code"
done
code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/login" -H 'Content-Type: application/json' --data "{\"password\":\"$PW_A\"}")
echo "correct password while blocked: HTTP $code"
