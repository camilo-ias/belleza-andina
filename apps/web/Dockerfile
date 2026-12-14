# syntax=docker/dockerfile:1

# ---- base: Node + dependency manifests, non-root user ----
FROM node:24-alpine AS base
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./

# ---- dev: all dependencies, Vite dev server with hot reload ----
FROM base AS dev
RUN npm ci
COPY --chown=node:node . .
# Bind mounts from the Windows filesystem don't deliver file-change events to
# Linux containers, so Vite's file watcher (chokidar) polls instead.
ENV CHOKIDAR_USEPOLLING=true
EXPOSE 5173
# --host: listen on all interfaces, so the dev server is reachable from outside the container.
CMD ["npm", "run", "dev", "--", "--host"]

# ---- build: type-check and bundle the app into dist/ ----
FROM dev AS build
RUN npm run build

# ---- prod: static files served by nginx as a non-root user, no Node at runtime ----
FROM nginx/nginx-unprivileged:alpine-slim AS prod
# Rendered at startup into /etc/nginx/conf.d/default.conf, filling in ${API_PROXY_TARGET}.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
# Included by the server block above (Content-Security-Policy and other security headers).
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
