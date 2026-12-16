# syntax=docker/dockerfile:1

# ─────────────────────────────────────────────────────────────────────
# Scriptable ETL — production image
#
# The web app is built with Vite and the API is bundled with esbuild, so
# the runtime image contains no TypeScript tooling. It serves the app and
# the API from a single port.
# ─────────────────────────────────────────────────────────────────────

# ---- dependencies ------------------------------------------------------
FROM node:22-alpine AS deps

WORKDIR /app
ENV npm_config_fund=false npm_config_audit=false

# better-sqlite3 and argon2 ship prebuilt binaries for musl, so a compiler
# is normally not needed. These are a fallback for platforms without one.
RUN apk add --no-cache python3 make g++

# Only the manifests, so this layer is cached until a dependency changes.
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/etl/package.json packages/etl/
COPY packages/server/package.json packages/server/
COPY packages/web/package.json packages/web/

RUN npm ci


# ---- build -------------------------------------------------------------
FROM deps AS build

WORKDIR /app
COPY . .

# Builds the web app into packages/web/dist and bundles the API into
# packages/server/dist.
RUN npm run build


# ---- runtime -----------------------------------------------------------
FROM node:22-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production \
    npm_config_fund=false \
    npm_config_audit=false

# Production dependencies only.
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/etl/package.json packages/etl/
COPY packages/server/package.json packages/server/
COPY packages/web/package.json packages/web/

RUN npm ci --omit=dev && npm cache clean --force \
    # The web app is bundled at build time, so React and the router are not
    # needed to serve it.
    && rm -rf node_modules/react node_modules/react-dom node_modules/react-router node_modules/scheduler

# The built application.
COPY --from=build /app/packages/server/dist packages/server/dist
COPY --from=build /app/packages/web/dist packages/web/dist

# The database lives on a volume so it survives a container replacement.
# Only this directory has to be writable, so nothing else is copied just to
# change its ownership.
RUN mkdir -p /app/data && chown node:node /app/data
USER node

ENV DATABASE_URL=/app/data/scriptetl.db \
    STATIC_DIR=/app/packages/web/dist \
    HOST=0.0.0.0 \
    PORT=4000

VOLUME ["/app/data"]
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "packages/server/dist/index.js"]
