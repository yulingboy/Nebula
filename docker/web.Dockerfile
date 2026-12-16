FROM oven/bun:1.3.9-slim AS build

WORKDIR /app
COPY package.json bun.lock bunfig.toml tsconfig.base.json ./
COPY . .
RUN bun install --frozen-lockfile
RUN bun run --filter @workspace/web build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY --from=build /app/apps/web/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
