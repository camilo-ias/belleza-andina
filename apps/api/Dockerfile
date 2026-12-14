# syntax=docker/dockerfile:1

# ---- base: Node + dependency manifests, non-root user ----
FROM node:24-alpine AS base
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./

# ---- dev: all dependencies, hot reload via `nest start --watch` ----
FROM base AS dev
RUN npm ci
COPY --chown=node:node . .
# Bind mounts from the Windows filesystem don't deliver file-change events to
# Linux containers, so TypeScript's watcher polls instead.
ENV TSC_WATCHFILE=DynamicPriorityPolling \
    TSC_WATCHDIRECTORY=RecursiveDirectoryUsingDynamicPriorityPolling
EXPOSE 3000
CMD ["npm", "run", "start:dev"]

# ---- build: compile TypeScript into dist/ ----
FROM dev AS build
RUN npm run build

# ---- prod: production dependencies + compiled output only ----
FROM base AS prod
ENV NODE_ENV=production
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
EXPOSE 3000
# instrumentation.js (OpenTelemetry) must load before the app; see src/instrumentation.ts.
CMD ["node", "--import", "./dist/instrumentation.js", "dist/main.js"]
