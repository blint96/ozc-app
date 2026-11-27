# syntax=docker/dockerfile:1.7
# REQ-OPS-001: obraz produkcyjny — Next.js standalone, multi-stage.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

FROM deps AS build
WORKDIR /app
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate && npm run build

# Prisma CLI (migrate deploy) w osobnym katalogu — w wersji z package-lock.json
FROM node:22-bookworm-slim AS prisma-cli
WORKDIR /cli
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package-lock.json .npmrc ./
RUN V=$(node -p "require('./package-lock.json').packages['node_modules/prisma'].version") \
  && rm package-lock.json && npm init -y >/dev/null && npm install --no-audit --no-fund "prisma@$V"

FROM node:22-bookworm-slim AS runner
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates tini curl && rm -rf /var/lib/apt/lists/* \
  && groupadd -r ozc -g 1001 && useradd -r -g ozc -u 1001 -d /app ozc
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 UPLOAD_DIR=/data/uploads
# aplikacja (standalone) + statyczne zasoby
COPY --from=build --chown=ozc:ozc /app/.next/standalone ./
COPY --from=build --chown=ozc:ozc /app/.next/static ./.next/static
COPY --from=build --chown=ozc:ozc /app/public ./public
# Prisma CLI + schemat i migracje (REQ-OPS-003: migrate deploy przy starcie)
COPY --from=build --chown=ozc:ozc /app/prisma ./prisma
COPY --from=prisma-cli --chown=ozc:ozc /cli/node_modules /opt/prisma-cli/node_modules
COPY --chown=ozc:ozc docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh && mkdir -p /data/uploads && chown -R ozc:ozc /data
USER ozc
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1
ENTRYPOINT ["/usr/bin/tini", "--", "/entrypoint.sh"]
CMD ["node", "server.js"]
