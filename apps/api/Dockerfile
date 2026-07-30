# 后端：NestJS 10 生产镜像（monorepo 内的 apps/api workspace）
FROM node:20-alpine AS builder
WORKDIR /app

ENV NODE_ENV=production

# 先装依赖（利用 Docker 层缓存）
COPY package.json package-lock.json* turbo.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/api/package.json apps/api/package.json
RUN npm ci

# 复制源码并构建共享包（CJS）+ 后端
COPY . .
RUN npm run build --workspace=@drone/shared \
 && npm run build --workspace=@drone/api

EXPOSE 3001
# 从仓库根运行，require('@drone/shared') 经 node_modules 软链解析到 packages/shared/dist
CMD ["node", "apps/api/dist/main"]
