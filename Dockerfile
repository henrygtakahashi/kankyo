# Kankyō: one hardened container (ADR-0010), built locally from this repository. No cloud
# build and no registry pull beyond the base image, which is pinned by version and by the
# digest of its multi-architecture index. docs/deployment.md says how and when to update it.
ARG NODE_IMAGE=docker.io/library/node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530

# 1. Build: every dependency from the lockfile, then the core, server and web builds.
FROM ${NODE_IMAGE} AS build
WORKDIR /src
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# 2. Production dependencies only, for the server and the core it imports.
FROM ${NODE_IMAGE} AS deps
WORKDIR /src
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund --omit=dev --workspace=@kankyo/server --include-workspace-root=false

# 3. Run: compiled code, the built web app and production dependencies; nothing else.
FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    KANKYO_DATA_DIR=/data \
    KANKYO_KEYS_DIR=/keys \
    KANKYO_WEB_ROOT=/app/apps/web/dist
WORKDIR /app
COPY --from=deps /src/node_modules ./node_modules
COPY --from=build /src/package.json ./
COPY --from=build /src/packages/core/package.json ./packages/core/
COPY --from=build /src/packages/core/dist ./packages/core/dist
COPY --from=build /src/apps/server/package.json ./apps/server/
# The whole dist folder, so the .sql migrations ship next to the compiled code.
COPY --from=build /src/apps/server/dist ./apps/server/dist
COPY --from=build /src/apps/web/dist ./apps/web/dist
# The only writable places: the database (/data, backed up) and the master key (/keys, not
# backed up, 0700). Owned by the image's non-root "node" user (uid 1000).
RUN mkdir -p /data /keys && chown node:node /data /keys && chmod 0700 /keys
USER node
VOLUME ["/data", "/keys"]
# Documentation only: the port is never published; Caddy reaches it on the proxy network.
EXPOSE 3000
CMD ["node", "apps/server/dist/main.js"]
