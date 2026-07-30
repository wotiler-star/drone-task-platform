# 前端：Next.js 14 生产镜像（monorepo 内的 apps/web workspace）
FROM node:20-alpine AS builder
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# 先装依赖（利用 Docker 层缓存）：复制各 workspace 的 manifest + 锁文件
COPY package.json package-lock.json* turbo.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci

# 复制源码并构建（NEXT_PUBLIC_* 在 next build 期被内联）
COPY . .
ENV NEXT_PUBLIC_USE_API=true
ENV NEXT_PUBLIC_API_URL=/api
RUN npm run build --workspace=@drone/shared \
 && npm run build --workspace=@drone/web

EXPOSE 3000
CMD ["npm", "run", "start", "--workspace=@drone/web"]
