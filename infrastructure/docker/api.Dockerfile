# API + worker image (same build, different entrypoint)
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable && apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @tsr/shared build && pnpm --filter @tsr/db generate && pnpm --filter @tsr/api build
# pnpm deploy links workspace packages back into /repo; replace them with real copies
RUN pnpm deploy --filter @tsr/api --prod --legacy /out && cp -r apps/api/dist /out/dist \
 && rm -rf /out/node_modules/@tsr/db /out/node_modules/@tsr/shared && mkdir -p /out/node_modules/@tsr/db \
 && cp -r packages/shared /out/node_modules/@tsr/shared && rm -rf /out/node_modules/@tsr/shared/node_modules \
 && cp -r packages/db/generated packages/db/prisma packages/db/index.js packages/db/index.d.ts packages/db/package.json /out/node_modules/@tsr/db/

FROM node:22-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates tini && rm -rf /var/lib/apt/lists/* \
 && useradd --system --create-home --uid 10001 app
ENV NODE_ENV=production TZ=UTC
WORKDIR /app
COPY --from=build --chown=app /out /app
USER app
EXPOSE 4100
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:4100/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/main.js"]
