# =============================================================================
# Portfolio backend — Hono (Node.js)
# Multi-stage build: compile TypeScript, then run a lean production image.
# =============================================================================
FROM node:20-slim AS builder

WORKDIR /app

# Install deps separately for better layer caching.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build


# =============================================================================
# Production image — only runtime deps + compiled output.
# =============================================================================
FROM node:20-slim AS runner

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/drizzle ./drizzle

USER node
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8000)+'/api/health/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/index.js"]
