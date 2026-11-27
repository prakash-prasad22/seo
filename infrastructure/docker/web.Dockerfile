# Next.js web image (standalone output)
FROM node:22-bookworm-slim AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile
# Public build-time values (never put secrets here)
ARG NEXT_PUBLIC_SITE_URL=https://theseorush.com
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=
ARG API_INTERNAL_URL=http://api:4100
# Set to "false" on staging/review deployments so robots.txt blocks all crawling
ARG ALLOW_INDEXING=true
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY API_INTERNAL_URL=$API_INTERNAL_URL ALLOW_INDEXING=$ALLOW_INDEXING NEXT_STANDALONE=true NODE_ENV=production
RUN pnpm --filter @tsr/shared build && pnpm --filter @tsr/web build

FROM node:22-bookworm-slim AS runtime
RUN useradd --system --uid 10001 app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 TZ=UTC
WORKDIR /app
COPY --from=build --chown=app /repo/apps/web/.next/standalone ./
COPY --from=build --chown=app /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=app /repo/apps/web/cache-handler.js ./apps/web/cache-handler.js
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
