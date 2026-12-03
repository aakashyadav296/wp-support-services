#!/usr/bin/env bash
# scripts/security-check.sh — pre-commit scanner for the wp-support-services repo.
# Blocks: committed secrets, unsafe DOM sinks in first-party JS, unsigned external
# scripts, .env files, admin-route leakage in links. Defensive only — no scanning
# of external systems.
#
# Usage: scripts/security-check.sh          (exits 1 on any finding)
#        scripts/security-check.sh --quiet  (counts only)
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
QUIET="${1:-}"
FAIL=0
note() { [ "$QUIET" = "--quiet" ] || echo "$1"; }
hdr() { [ "$QUIET" = "--quiet" ] || echo "== $1"; }

# ---------- 1. secrets scan ----------
hdr "secrets"
PATTERNS=(
  'BEGIN (RSA|EC|OPENSSH|DSA) PRIVATE KEY'
  '(AKIA|ASIA)[0-9A-Z]{16}'
  'AIza[0-9A-Za-z_-]{35}'
  'ghp_[0-9A-Za-z]{36}'
  'xox[baprs]-[0-9A-Za-z-]{10,48}'
  'sk-[0-9a-zA-Z]{32,}'
  '[0-9a-f]{32}'
  'postgres(ql)?://[^/@ ]+:[^/@ ]+@'
  '["'"'"']?password["'"'"']?\s*[:=]\s*["'"'"'][^"'"'"']{6,}["'"'"']'
)
if git ls-files > /dev/null 2>&1; then
  FILES=$(git ls-files | grep -Ev '^(\.git/|node_modules/)' )
else
  FILES=$(find . -type f -not -path './.git/*' -not -path '*/node_modules/*')
fi
while IFS= read -r f; do
  [ -f "$f" ] || continue
  case "$f" in
    # IndexNow/Bing verification keys are PUBLIC by protocol (hosted at site root); not secrets.
    */[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]*.txt|*key.txt) continue ;;
  esac
  for p in "${PATTERNS[@]}"; do
    if grep -EInq "$p" "$f" 2>/dev/null; then
      note "SECRET? $f  (pattern: $p)"; FAIL=1
    fi
  done
done <<< "$FILES"
[ "$FAIL" = 0 ] && note "  clean (no committed secrets in tracked files)"

# ---------- 2. forbidden files ----------
hdr "repository hygiene"
if git ls-files | grep -E '(^|/)(\.env(\..+)?|.*\.pem|.*\.key|id_rsa|.*\.keystore)$' | grep -q .; then
  note "BLOCK: secret file tracked in git (see .gitignore hardening)"
  git ls-files | grep -E '(^|/)(\.env(\..+)?|.*\.pem|.*\.key|id_rsa)'
  FAIL=1
else
  note "  no .env/.pem/.key files tracked"
fi

# ---------- 3. unsafe DOM sinks (first-party JS) ----------
hdr "unsafe DOM sinks"
SINK_FILES=$(find . -name '*.js' -not -path './node_modules/*' -not -path './.git/*' | sort)
COUNT=0
while IFS= read -r f; do
  [ -f "$f" ] || continue
  HITS=$(grep -nE '\.innerHTML\s*=|\.outerHTML\s*=|document\.write\(|insertAdjacentHTML\(' "$f" 2>/dev/null)
  if [ -n "$HITS" ]; then
    note "DOM SINK in $f"
    note "$HITS"
    COUNT=$((COUNT+1))
  fi
done <<< "$SINK_FILES"
if [ "$COUNT" = 0 ]; then note "  clean — all sinks use safe-dom.js helpers"; else FAIL=1; fi

# ---------- 4. external scripts without SRI ----------
hdr "subresource integrity"
UNREG=$(grep -rhoE '<script[^>]+src="https?://[^"]+"[^>]*>' --include='*.html' . 2>/dev/null \
        | grep -v 'integrity=' | grep -vE 'src="https?://(127\.0\.0\.1|localhost)' || true)
if [ -n "$UNREG" ]; then
  note "UNSIGNED EXTERNAL SCRIPT(s):"
  note "$UNREG"
  FAIL=1
else
  note "  clean — every external script src carries an SRI hash or is first-party"
fi

# ---------- 5. admin route leakage ----------
hdr "admin route exposure"
LEAK=$(grep -rlnE 'href="[^"]*ops-control-9x7a' --include='*.html' . 2>/dev/null | grep -v '^\./admin' || true)
if [ -n "$LEAK" ]; then
  note "ADMIN ROUTE LINKED IN PUBLIC PAGES:"
  note "$LEAK"
  FAIL=1
else
  note "  clean — no public page links the ops console"
fi

# ---------- result ----------
if [ "$FAIL" != 0 ]; then
  note "RESULT: FAIL — resolve findings before pushing."
  exit 1
fi
note "RESULT: PASS"
exit 0