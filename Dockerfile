# syntax=docker/dockerfile:1

# NOINDEX=true builds a test preview: meta robots noindex on every page, an
# X-Robots-Tag header and a Disallow-all robots.txt. Production leaves it false.
# SOURCE_COMMIT (optional) is written to /version.json for deploy checks.

# ---------- build stage ----------
FROM oven/bun:1 AS build
ARG NOINDEX=false
WORKDIR /app

# install deps (cached layer)
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# build static site
COPY . .
RUN if [ "$NOINDEX" = "true" ]; then \
      bun run build:preview && printf 'User-agent: *\nDisallow: /\n' > dist/robots.txt; \
    else \
      bun run build; \
    fi

# ---------- serve stage ----------
FROM nginx:1.27-alpine AS serve
ARG NOINDEX=false
ARG SOURCE_COMMIT=unknown
RUN rm -rf /usr/share/nginx/html/*
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-headers.conf /etc/nginx/snippets/qxp-headers.conf
RUN if [ "$NOINDEX" = "true" ]; then \
      echo 'add_header X-Robots-Tag "noindex, nofollow, noarchive" always;' >> /etc/nginx/snippets/qxp-headers.conf; \
    fi
COPY --from=build /app/dist /usr/share/nginx/html
RUN printf '{"commit":"%s"}\n' "$SOURCE_COMMIT" > /usr/share/nginx/html/version.json

# 14-day access-log retention: daily files + cleanup every 10 min (busybox crond)
COPY deploy/log-retention.sh /usr/local/bin/qxp-log-retention
COPY deploy/40-qxp-log-retention.sh /docker-entrypoint.d/40-qxp-log-retention.sh
RUN chmod 755 /usr/local/bin/qxp-log-retention /docker-entrypoint.d/40-qxp-log-retention.sh \
 && mkdir -p /var/log/nginx/qxp /etc/crontabs \
 && echo '*/10 * * * * /usr/local/bin/qxp-log-retention' > /etc/crontabs/root

EXPOSE 80
# healthy = the site answers. Availability never depends on the cron: if the
# log-retention crond has died, the check just starts it again (every 30 s).
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null 2>&1 || exit 1; pgrep crond >/dev/null || crond -b -c /etc/crontabs; exit 0

CMD ["nginx", "-g", "daemon off;"]
