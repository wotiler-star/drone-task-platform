# 云翼接单 · 无人机接单与服务平台

> 复刻全球头部无人机平台（Zeitview、DroneDeploy、Pix4D、Propeller、Aerobotics、FlytBase、Drone People 等）的核心能力，
> 采用科学实用的前后端架构，兼顾 SEO/GEO，并为移动端 App 预留统一共享层。

## 技术栈

| 层 | 技术 | 说明 |
|---|---|---|
| Web 前端 | Next.js 14 (App Router) + React 18 + TypeScript + Tailwind | SSR/SSG/ISR，SEO/GEO 关键 |
| 后端 API | NestJS 10 + class-validator | 模块化单体，可平滑演进为微服务 |
| 共享层 | `@drone/shared` (npm workspace) | 类型 / zod 校验 / 设计令牌 / API 客户端，Web 与 App 复用 |
| 工程化 | npm workspaces + Turborepo | Monorepo，统一依赖与脚本 |
| 数据存储 | 内存仓储（生产换 PostgreSQL + PostGIS） | 结构已为空间查询（`附近飞手`）预留 |

## 目录

```
packages/shared   共享领域类型、校验、设计令牌、API 客户端
apps/web         Next.js 前端（首页/任务市场/飞手库/城市落地页）
apps/api         NestJS 后端（pilots/tasks/matching/payments/reviews/search）
```

## 复刻的竞品特色功能

- 🤖 AI 智能撮合（`/matching/:taskId`，多因子可解释评分）
- 💳 担保托管支付（`/payments/:taskId/{fund,release,refund,dispute}`）
- 🛡️ 合规验证 + 数字信任令牌（飞手 verification + trustToken）
- 🗺️ 地图化任务范围（`apps/web/src/components/MapView.tsx`：真实可交互地图，按米绘制任务半径圈 + 附近飞手标记）
- 📊 在线数据交付（2D 正射/3D/点云/热图/报告，作品集展示）
- 🌐 程序化「城市 × 行业」SEO 落地页（SSG + JSON-LD + FAQ，GEO 友好）
- 🔌 开放 API（企业对接调度与机队系统）

## 本地运行

```bash
npm install            # 安装所有 workspace 依赖
npm run dev           # 同时启动 Web(3000) 与 API(3001)
# 或分别：
npm run dev:web
npm run dev:api
```

前端默认使用本地种子数据（见 `apps/web/src/lib/data.ts`）。
当后端就绪，设置环境变量 `NEXT_PUBLIC_USE_API=true` 即切换为真实 API（契约一致）。

## 地图（任务范围可视化）

`MapView` 组件（`apps/web/src/components/MapView.tsx`）复刻竞品"地图化任务"特色：

- **高德 AMap（推荐，国内合规）**：在 `.env.local` 配置 `NEXT_PUBLIC_AMAP_KEY`（Web 端 JS API Key）
  与 `NEXT_PUBLIC_AMAP_SECURITY_CODE`，地图自动切换为真实高德底图（中文标注、国内坐标系）。
- **OpenStreetMap 兜底（零配置）**：未配置 Key 时自动使用 `Leaflet + OpenStreetMap`，无需任何 Key 即可立即渲染。
- 两者都按**米**精确绘制任务半径圈（`Task.radiusMeters`），并叠加附近飞手标记；
  加载前显示 SVG 示意图占位，保障首屏即给出"任务范围"视觉。

**发布页反向地理编码（点图自动识别城市）**：`apps/web/src/lib/geocode.ts` + `TaskLocationPicker`
在发布页点击地图设定位置后，自动调用反向地理编码识别城市/区域/国家：
- 配置高德 Key 时优先用 `AMap.Geocoder`（中文地址，国内精准）；
- 否则降级 OpenStreetMap `Nominatim`（无需 Key）。
识别结果自动回填发布表单的城市/区域字段（可手动覆盖），并展示"已自动识别"提示。

切换示例（`.env.local`）：

```bash
NEXT_PUBLIC_AMAP_KEY=你的高德Web端Key
NEXT_PUBLIC_AMAP_SECURITY_CODE=你的高德安全密钥
```

## 生产构建

```bash
npm run build:web
npm run build:api
```

## 容器化部署（Docker Compose 一键起）

仓库已包含 `apps/web/Dockerfile`、`apps/api/Dockerfile`、`deploy/nginx.conf` 与更新后的 `docker-compose.yml`，可一键把整套（前端 + 后端 + 反向代理）跑起来：

```bash
# 1) 安装 Docker 与 Docker Compose v2
# 2)（可选）启用 PostGIS：取消 docker-compose.yml 中 api 服务的 DATABASE_URL 注释
# 3) 构建并启动
docker compose up -d --build
# 4) 访问 http://<服务器IP>:8080 （Nginx 入口：/ 走前端，/api 走后端）
```

要点：
- 前端在构建期内联 `NEXT_PUBLIC_USE_API=true` 与 `NEXT_PUBLIC_API_URL=/api`；Nginx 把 `/api/*` 去前缀转发到 `api:3001`，浏览器走同源、无需 CORS。
- 未配置 `DATABASE_URL` 时，后端自动降级为内存数据（含种子），平台照常可用；配置 PostGIS 后「附近飞手」等空间能力生效。
- 高德地图：复制 `.env.example` 为 `.env` 并在**前端构建前**设置 `NEXT_PUBLIC_AMAP_KEY` / `NEXT_PUBLIC_AMAP_SECURITY_CODE`；留空则使用 Leaflet + OpenStreetMap 兜底底图。
- 仅前端上 Vercel / 静态 Node 主机：`NEXT_PUBLIC_USE_API=true`、`NEXT_PUBLIC_API_URL=<后端地址>`，再 `next build && next start`。

## App 基础（为移动端预留）

`packages/shared` 同时被 Web 与未来的 **React Native + Expo** App 复用：
所有业务类型、zod 校验、设计令牌、API 客户端均平台无关，App 可直接 `import` 复用，
实现「Web 与 App 共享同一份契约与视觉体系」，大幅降低多端维护成本。
