FROM oven/bun:1.3.9-slim AS build

WORKDIR /app

# 先复制仓库清单，再安装全部 workspace 依赖并生成 Prisma Client。
COPY package.json bun.lock bunfig.toml tsconfig.base.json ./
COPY . .
RUN bun install --frozen-lockfile
RUN cd packages/database && bunx prisma generate
RUN bun run --filter @workspace/api build

FROM oven/bun:1.3.9-slim AS runtime

ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

COPY --from=build --chown=bun:bun /app /app
RUN mkdir -p /data/media && chown -R bun:bun /data/media

USER bun
EXPOSE 3000

CMD ["bun", "apps/server/dist/apps/server/src/main.js"]
