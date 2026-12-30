#!/usr/bin/env bash
# Read-only health check for the custom-cut verification stack.
# Usage: bash doctor.sh
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
THEME_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
DOCKER="/mnt/c/Users/matta/AppData/Local/Programs/DockerDesktop/resources/bin/docker.exe"
SITE_URL="http://localhost:8003"
ok=1

check() {
  local label="$1"; shift
  if "$@" >/tmp/doctor-check.out 2>&1; then
    echo "[OK]   $label"
  else
    echo "[FAIL] $label"
    sed 's/^/       /' /tmp/doctor-check.out
    ok=0
  fi
}

echo "== custom-cut verification doctor =="

check "wordpress container running (clearcutcomms)" bash -c "'$DOCKER' ps --filter name=^clearcutcomms\$ --filter status=running --format '{{.Names}}' | grep -q clearcutcomms"
check "db container running (wpstorage)" bash -c "'$DOCKER' ps --filter name=^wpstorage\$ --filter status=running --format '{{.Names}}' | grep -q wpstorage"
check "wp-cli container running" bash -c "'$DOCKER' ps --filter name=wp-cli --filter status=running --format '{{.Names}}' | grep -q wp-cli"
check "site responds 200 at $SITE_URL/" bash -c "[ \"\$(curl -s -o /dev/null -w '%{http_code}' $SITE_URL/)\" = 200 ]"
check "custom-cut theme is active" bash -c "'$DOCKER' exec \$($DOCKER ps --filter name=wp-cli --format '{{.Names}}' | head -1) wp theme list --status=active --field=name --allow-root 2>/dev/null | grep -q '^custom-cut\$'"
check "build/index.css exists (frontend compiled)" test -f "$THEME_ROOT/build/index.css"
check "Playwright chromium installed (Windows Node)" bash -c "find '/mnt/c/Users/matta/AppData/Local/ms-playwright' -maxdepth 1 -iname 'chromium-*' 2>/dev/null | grep -q chromium"

echo
if [ "$ok" = 1 ]; then
  echo "All checks passed. Site is reachable and drivable at $SITE_URL"
else
  echo "One or more checks failed. Fix before driving the app (see Launch section in SKILL.md)."
fi
