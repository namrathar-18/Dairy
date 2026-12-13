# syntax=docker/dockerfile:1
# ---- Multi-stage build (Lab 3): small, non-root, health-checked image ----
FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./

# Stage "test": `docker build --target test .` runs the unit tests (used by Jenkins)
FROM base AS test
RUN npm ci
COPY server.js server.test.js ./
RUN npm test

# Stage "prod-deps": only production dependencies
FROM base AS prod-deps
RUN npm ci --omit=dev && npm cache clean --force

# Final runtime image (default build target)
FROM node:20-alpine AS runtime
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY package.json server.js ./
RUN mkdir -p /data && chown -R node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "server.js"]
