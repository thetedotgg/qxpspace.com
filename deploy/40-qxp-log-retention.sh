#!/bin/sh
# nginx image entrypoint hook: prepare the access-log folder and start the
# retention job (busybox crond, every 10 minutes) before nginx starts.
# owner nginx (workers write), group root + 770 so the root cron job can prune
# even with all capabilities dropped (no CAP_DAC_OVERRIDE)
# (chmod while root still owns it — without CAP_FOWNER root can't chmod later)
mkdir -p /var/log/nginx/qxp
chmod 770 /var/log/nginx/qxp
chown nginx:root /var/log/nginx/qxp
/usr/local/bin/qxp-log-retention || true
crond -b -c /etc/crontabs || echo "qxp: crond did not start; access logs are only pruned at container start" >&2
