# syntax=docker/dockerfile:1
ARG NODE_IMAGE=node:22-bookworm-slim
ARG CADDY_VERSION=2.11.7
FROM caddy:${CADDY_VERSION}-builder AS caddy-build
ARG CADDY_VERSION
ARG CADDY_EXTRA_MODULES
RUN CGO_ENABLED=0 xcaddy build v${CADDY_VERSION} \
    --with github.com/mholt/caddy-l4@83261eddca6a4a20bcdb8790f6393d9e6f140abf \
    ${CADDY_EXTRA_MODULES} --output /usr/bin/caddy
# xcaddy's official builder adds file capabilities. Remove them: Compose uses
# an unprivileged-port sysctl and drops capabilities, so exec must not request any.
RUN if [ -n "$(getcap /usr/bin/caddy)" ]; then setcap -r /usr/bin/caddy; fi

FROM ${NODE_IMAGE} AS frontend-build
WORKDIR /build
COPY CaddyServer-frontend/package*.json ./
RUN npm ci
COPY CaddyServer-frontend/ ./
RUN npm run build

FROM ${NODE_IMAGE} AS backend-build
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY CaddyServer-backend/package*.json ./
ENV npm_config_nodedir=/usr/local npm_config_build_from_source=true
RUN npm ci --omit=dev

FROM ${NODE_IMAGE}
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates tini libstdc++6 && rm -rf /var/lib/apt/lists/*
WORKDIR /app/CaddyServer-backend
COPY --from=caddy-build /usr/bin/caddy /usr/local/bin/caddy
COPY --from=backend-build /build/node_modules ./node_modules
# Deliberate allowlist: never ship the repository's sample DB, accounts or configs.
COPY CaddyServer-backend/server.js CaddyServer-backend/db.js CaddyServer-backend/auth.js CaddyServer-backend/terminal.js ./
COPY --from=frontend-build /build/dist /app/CaddyServer-frontend/dist
COPY docker/ /app/docker/
RUN mkdir -p /data /config /srv && chown -R node:node /app /data /config /srv
ENV NODE_ENV=production CONTAINER_MODE=true PORT=4000 \
    DATABASE_PATH=/data/database.sqlite CADDYFILE_PATH=/data/Caddyfile \
    XDG_DATA_HOME=/data XDG_CONFIG_HOME=/config HOME=/data \
    CADDY_ADMIN_API=http://127.0.0.1:2019
USER node
EXPOSE 80 443 443/udp 4000
VOLUME ["/data", "/config"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 CMD ["node", "/app/docker/healthcheck.js"]
ENTRYPOINT ["/usr/bin/tini", "--", "node", "/app/docker/start.js"]
