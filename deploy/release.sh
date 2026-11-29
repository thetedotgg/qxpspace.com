#!/usr/bin/env bash
# Deploys a TEST PREVIEW (noindex) of the current commit as its own Coolify
# service. It never touches the production service, DNS or other apps.
#
#   cp deploy/preview.env.example deploy/preview.env   # once; fill in, keep untracked
#   bash deploy/release.sh
#
# What it does: checks the tree is clean, ships `git archive HEAD` to the server
# over SSH, builds the image THERE with NOINDEX=true (Dockerfile), then runs
# deploy/server-release.py on the server, which creates/updates the preview's
# own Coolify service with a short-lived API token and revokes it afterwards.
# Server-specific ids (Coolify server/destination) live only on the server in
# $REMOTE_DIR/coolify-target.json — never in this repository.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

CONF="deploy/preview.env"
[ -f "$CONF" ] || { echo "Missing $CONF (see deploy/preview.env.example)." >&2; exit 1; }
# shellcheck disable=SC1090
. "$CONF"
: "${PREVIEW_HOST:?set PREVIEW_HOST in $CONF}"
: "${REMOTE:?set REMOTE (ssh alias) in $CONF}"
: "${REMOTE_DIR:?set REMOTE_DIR in $CONF}"

if [ -n "$(git status --porcelain)" ]; then
  echo "Working tree is not clean. A preview is only released from a commit." >&2
  exit 1
fi
COMMIT="$(git rev-parse HEAD)"
SHORT="${COMMIT:0:12}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
BUILD_DIR="$REMOTE_DIR/build-$SHORT-$STAMP"

# local gate first: type-check + preview build must pass
bun install --frozen-lockfile >/dev/null
bun run build:preview >/dev/null
grep -q 'name="robots" content="noindex' dist/index.html || { echo "noindex meta missing in build" >&2; exit 1; }

ssh -o BatchMode=yes "$REMOTE" "install -d -m 700 '$REMOTE_DIR' '$BUILD_DIR'"
git archive --format=tar HEAD | gzip -1 | ssh -o BatchMode=yes "$REMOTE" "tar -xzf - -C '$BUILD_DIR'"
scp -q -o BatchMode=yes deploy/compose.template.yml deploy/server-release.py "$REMOTE:$REMOTE_DIR/"

IMAGE="$(ssh -o BatchMode=yes "$REMOTE" "docker build -q --build-arg NOINDEX=true --build-arg SOURCE_COMMIT='$COMMIT' \
  --label 'org.opencontainers.image.revision=$COMMIT' -t 'qxpspace-preview:$SHORT' '$BUILD_DIR'")"
echo "image $IMAGE (commit $SHORT)"
ssh -o BatchMode=yes "$REMOTE" "python3 '$REMOTE_DIR/server-release.py' '$IMAGE' '$COMMIT' '$PREVIEW_HOST'"

echo "public address:"
curl -s -m 20 -o /dev/null -w '  HTTP %{http_code}\n' "https://$PREVIEW_HOST/"
curl -s -m 20 "https://$PREVIEW_HOST/version.json"
curl -sI -m 20 "https://$PREVIEW_HOST/" | grep -i '^x-robots-tag' || { echo "MISSING X-Robots-Tag header" >&2; exit 1; }
