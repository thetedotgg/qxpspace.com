#!/bin/sh
# Access-log retention for the qxpspace nginx container (runs every 10 minutes
# via crond and once at container start). nginx writes one file per UTC day:
#   /var/log/nginx/qxp/access-YYYY-MM-DD.log
# Keeps today + the 13 previous days (14 days), deletes everything older, and as
# a size guard drops the oldest files while the folder is over 16 MB.
set -u
DIR=/var/log/nginx/qxp
KEEP_DAYS=14
MAX_KB=16384
[ -d "$DIR" ] || exit 0
cutoff=$(date -u -d "@$(( $(date -u +%s) - (KEEP_DAYS - 1) * 86400 ))" +%Y-%m-%d)
for f in "$DIR"/access-*.log; do
  [ -e "$f" ] || continue
  day=${f##*/access-}; day=${day%.log}
  case "$day" in
    [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]) [ "$day" \< "$cutoff" ] && rm -f "$f" ;;
    *) rm -f "$f" ;;  # unexpected name (e.g. "undated"): never keep it
  esac
done
while [ "$(du -sk "$DIR" | cut -f1)" -gt "$MAX_KB" ]; do
  oldest=$(ls -1 "$DIR"/access-*.log 2>/dev/null | sort | head -n 1)
  [ -n "$oldest" ] || break
  rm -f "$oldest"
done
