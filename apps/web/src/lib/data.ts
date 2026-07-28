import { apiClient } from '@drone/shared';
import type { Pilot, Task, Review, MatchScore, Paginated, Industry, NearbyPilot, NoFlyZone, DeliverableInput, Deliverable, DeliverableStatus } from '@drone/shared';
import { pilots as mockPilots, tasks as mockTasks, reviews as mockReviews } from './mock-data';
import { haversine } from './geo';
import { getNoFlyZonesNear, taskViolatesAnyZone } from './noFlyZones';

/**
 * 数据访问层：默认使用本地种子数据（保证站点可独立渲染、构建稳定）；
 * 当后端就绪，将 NEXT_PUBLIC_USE_API=true 即无缝切换为真实 API。
 * 这是"API 优先"架构的体现——前端与后端通过同一契约解耦。
 */
const USE_API = process.env.NEXT_PUBLIC_USE_API === 'true';

function paginate<T>(items: T[], page = 1, pageSize = 12): Paginated<T> {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

export async function getPilots(params: {
  city?: string;
  industry?: Industry;
  page?: number;
} = {}): Promise<Paginated<Pilot>> {
  if (USE_API) {
    const q: Record<string, string | number> = {};
    if (params.city) q.city = params.city;
    if (params.industry) q.industry = params.industry;
    if (params.page) q.page = params.page;
    return apiClient.listPilots(q);
  }
  let list = [...mockPilots];
  if (params.city) list = list.filter((p) => p.city === params.city);
  if (params.industry) list = list.filter((p) => p.industries.includes(params.industry!));
  return paginate(list, params.page ?? 1);
}

export async function getPilot(id: string): Promise<Pilot | null> {
  if (USE_API) {
    try {
      return await apiClient.getPilot(id);
    } catch {
      return null;
    }
  }
  return mockPilots.find((p) => p.id === id) ?? null;
}

export async function getTasks(params: {
  city?: string;
  industry?: Industry;
  status?: string;
  page?: number;
} = {}): Promise<Paginated<Task>> {
  if (USE_API) {
    const q: Record<string, string | number> = {};
    if (params.city) q.city = params.city;
    if (params.industry) q.industry = params.industry;
    if (params.status) q.status = params.status;
    if (params.page) q.page = params.page;
    return apiClient.listTasks(q);
  }
  let list = [...mockTasks];
  if (params.city) list = list.filter((t) => t.city === params.city);
  if (params.industry) list = list.filter((t) => t.industry === params.industry);
  if (params.status) list = list.filter((t) => t.status === params.status);
  return paginate(list, params.page ?? 1);
}

export async function getTask(id: string): Promise<Task | null> {
  if (USE_API) {
    try {
      return await apiClient.getTask(id);
    } catch {
      return null;
    }
  }
  return mockTasks.find((t) => t.id === id) ?? null;
}

export async function getReviewsForPilot(pilotId: string): Promise<Review[]> {
  if (USE_API) return apiClient.listReviews(pilotId);
  return mockReviews.filter((r) => r.pilotId === pilotId);
}

/** 任务候选飞手（复刻 AI 智能撮合）：优先本城、同行业、评分高、响应快 */
export async function getMatchesForTask(taskId: string): Promise<{ task: Task | null; matches: MatchScore[] }> {
  const task = await getTask(taskId);
  if (!task) return { task: null, matches: [] };
  if (USE_API) {
    const matches = await apiClient.match(taskId);
    return { task, matches };
  }
  const scored = mockPilots
    .map((p) => {
      let score = 50;
      const reasons: string[] = [];
      if (p.industries.includes(task.industry)) {
        score += 20;
        reasons.push('行业高度匹配');
      }
      if (p.city === task.city) {
        score += 15;
        reasons.push('同城可快速到场');
      }
      score += Math.round((p.rating - 4) * 20);
      if (p.rating >= 4.8) reasons.push('高评分飞手');
      if (p.responseMins <= 15) {
        score += 8;
        reasons.push('平均 15 分钟内响应');
      }
      if (p.verification === 'trusted') {
        score += 7;
        reasons.push('已通过可信验证（数字信任令牌）');
      }
      return { pilotId: p.id, score: Math.min(100, score), reasons };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  return { task, matches: scored };
}

export async function getPilotById(id: string) {
  return getPilot(id);
}

/** 任务附近的飞手（复刻"附近飞手"空间查询；后端由 PostGIS ST_Distance 实现，按距离升序） */
export async function getPilotsNear(task: Task, limit = 8): Promise<NearbyPilot[]> {
  if (USE_API) {
    // 真实后端：/search?near=lat,lng&radius=...（PostGIS ST_DWithin + ST_Distance，米）
    return apiClient.nearbyPilots(task.location.lat, task.location.lng, task.radiusMeters ?? 5000, {
      industry: task.industry,
      limit,
    });
  }
  // 前端演示：haversine 回退（与后端 PostGIS 结果口径一致）
  return [...mockPilots]
    .map((p) => ({ p, d: haversine(task.location, p.location) }))
    .filter((x) => x.d <= (task.radiusMeters ?? 5000))
    .sort((a, b) => a.d - b.d)
    .slice(0, limit)
    .map((x) => ({ ...x.p, distanceMeters: Math.round(x.d) }));
}

/**
 * 任务附近禁飞区（复刻"空域合规"）：USE_API 时走后端 PostGIS 多边形（/no-fly-zones?near=&radius=），
 * 否则本地种子（与后端共享同一份 geometry）。
 */
export async function getNoFlyZonesForTask(task: Task): Promise<NoFlyZone[]> {
  if (USE_API) {
    return apiClient.listNoFlyZones({
      near: [task.location.lat, task.location.lng],
      radius: task.radiusMeters ?? 5000,
    });
  }
  return getNoFlyZonesNear(task.location, task.radiusMeters ?? 0);
}

/** 指定点附近禁飞区（发布页合规校验用；USE_API 时走后端） */
export async function getNoFlyZonesNearPoint(
  center: { lat: number; lng: number },
  radius: number,
): Promise<NoFlyZone[]> {
  if (USE_API) {
    return apiClient.listNoFlyZones({ near: [center.lat, center.lng], radius });
  }
  return getNoFlyZonesNear(center, radius);
}

/** 指定点范围是否侵入禁飞区（发布页实时合规校验） */
export function violatesNoFlyZonesAt(
  center: { lat: number; lng: number },
  radius: number,
  zones: NoFlyZone[],
): NoFlyZone[] {
  return taskViolatesAnyZone(center, radius, zones);
}

/* =========================================================================
 * 订单履约闭环（复刻"担保交易 + 数据交付"）
 * USE_API 时透传后端 /orders；演示模式直接改写 mockTasks，保证无后端也能跑通。
 * ========================================================================= */

let _seq = 0;
function localId(prefix: string): string {
  _seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${_seq}`;
}

/** 演示身份：默认以第一个飞手/发布方身份操作（UI 可切换） */
export const DEMO_POSTER_ID = 'u-9001';
export const DEMO_PILOT_ID = 'p-1001';

/** 扁平化的交付物资产（成果中心用） */
export interface DeliverableAsset {
  taskId: string;
  taskTitle: string;
  pilotId?: string;
  posterId: string;
  deliverable: Deliverable;
}

/** 我的订单：按飞手 / 发布方 / 状态筛选 */
export async function getOrders(params: { pilotId?: string; posterId?: string; status?: string } = {}): Promise<Task[]> {
  if (USE_API) return apiClient.listOrders(params);
  let list = [...mockTasks];
  if (params.pilotId) list = list.filter((t) => t.pilotId === params.pilotId);
  if (params.posterId) list = list.filter((t) => t.posterId === params.posterId);
  if (params.status) list = list.filter((t) => t.status === params.status);
  return list;
}

/** 我的数据资产：跨订单扁平化所有交付物（成果中心） */
export async function getDeliverables(params: { pilotId?: string; posterId?: string } = {}): Promise<DeliverableAsset[]> {
  const orders = await getOrders(params);
  const out: DeliverableAsset[] = [];
  for (const t of orders) {
    for (const d of t.deliverables ?? []) {
      out.push({ taskId: t.id, taskTitle: t.title, pilotId: t.pilotId, posterId: t.posterId, deliverable: d });
    }
  }
  return out;
}

function demoFindTask(taskId: string): Task {
  const t = mockTasks.find((x) => x.id === taskId);
  if (!t) throw new Error('任务不存在');
  return t;
}

/** 飞手接单：matched + 自动托管资金（演示闭环） */
export async function acceptOrder(taskId: string, pilotId: string): Promise<Task> {
  if (USE_API) return apiClient.acceptOrder(taskId, pilotId);
  const t = demoFindTask(taskId);
  if (t.status !== 'open') throw new Error(`任务当前状态「${t.status}」不可接单`);
  t.pilotId = pilotId;
  t.status = 'matched';
  t.assignedAt = new Date().toISOString();
  if (t.escrow === 'none' && t.budget > 0) t.escrow = 'funded';
  return t;
}

/** 开始作业：matched → in_progress */
export async function startOrder(taskId: string): Promise<Task> {
  if (USE_API) return apiClient.startOrder(taskId);
  const t = demoFindTask(taskId);
  if (t.status !== 'matched') throw new Error(`仅「已接单」可开始作业，当前为「${t.status}」`);
  t.status = 'in_progress';
  t.startedAt = new Date().toISOString();
  return t;
}

/** 提交交付：in_progress → delivered，写入交付物（逐件待验收） */
export async function submitOrder(taskId: string, deliverables: DeliverableInput[]): Promise<Task> {
  if (USE_API) return apiClient.submitOrder(taskId, deliverables);
  const t = demoFindTask(taskId);
  if (t.status !== 'in_progress') throw new Error(`仅「执行中」可提交交付，当前为「${t.status}」`);
  const now = new Date().toISOString();
  t.deliverables = deliverables.map<Deliverable>((d) => ({
    id: localId('d'),
    type: d.type,
    title: d.title,
    url: d.url,
    thumbnailUrl: d.thumbnailUrl,
    note: d.note,
    createdAt: now,
    status: 'pending',
  }));
  t.status = 'delivered';
  t.submittedAt = now;
  return t;
}

/** 验收通过：delivered → completed + 放款 */
export async function completeOrder(taskId: string): Promise<Task> {
  if (USE_API) return apiClient.completeOrder(taskId);
  const t = demoFindTask(taskId);
  if (t.status !== 'delivered') throw new Error(`仅「待验收」可确认完成，当前为「${t.status}」`);
  t.status = 'completed';
  t.completedAt = new Date().toISOString();
  if (t.escrow === 'funded') t.escrow = 'released';
  return t;
}

/** 提起纠纷：托管转 disputed */
export async function disputeOrder(taskId: string, reason?: string): Promise<Task> {
  if (USE_API) return apiClient.disputeOrder(taskId, reason);
  const t = demoFindTask(taskId);
  if (t.status !== 'delivered') throw new Error(`仅「待验收」可提起纠纷，当前为「${t.status}」`);
  t.escrow = 'disputed';
  t.disputeReason = reason;
  return t;
}

/** 取消：open/matched → cancelled（已托管则退款） */
export async function cancelOrder(taskId: string): Promise<Task> {
  if (USE_API) return apiClient.cancelOrder(taskId);
  const t = demoFindTask(taskId);
  if (t.status !== 'open' && t.status !== 'matched') throw new Error(`仅「招募中/已接单」可取消，当前为「${t.status}」`);
  if (t.escrow === 'funded') t.escrow = 'refunded';
  t.status = 'cancelled';
  return t;
}

/** 发布方逐件验收/退回交付物 */
export async function acceptDeliverable(taskId: string, deliverableId: string, status: DeliverableStatus): Promise<Task> {
  if (USE_API) return apiClient.acceptDeliverable(taskId, deliverableId, status);
  const t = demoFindTask(taskId);
  if (t.status !== 'delivered') throw new Error(`仅「待验收」可验收交付物，当前为「${t.status}」`);
  const d = (t.deliverables ?? []).find((x) => x.id === deliverableId);
  if (!d) throw new Error('交付物不存在');
  d.status = status;
  return t;
}

/** 在交付物上新增协作标注（发布方 / 飞手） */
export async function addAnnotation(
  taskId: string,
  deliverableId: string,
  input: { text: string; x: number; y: number; author: string; view?: { rx: number; ry: number } },
): Promise<Task> {
  if (USE_API) return apiClient.addAnnotation(taskId, deliverableId, input);
  const t = demoFindTask(taskId);
  if (t.status !== 'delivered' && t.status !== 'completed') throw new Error(`仅「待验收/已完成」阶段可标注，当前为「${t.status}」`);
  const d = (t.deliverables ?? []).find((x) => x.id === deliverableId);
  if (!d) throw new Error('交付物不存在');
  d.annotations = d.annotations ?? [];
  d.annotations.push({
    id: localId('anno'),
    x: input.x,
    y: input.y,
    text: input.text,
    author: input.author,
    createdAt: new Date().toISOString(),
    resolved: false,
    view: input.view,
  });
  return t;
}

/** 飞手退回后重新提交版本（追加 versions，重置为待验收） */
export async function resubmitDeliverable(
  taskId: string,
  deliverableId: string,
  input: { url: string; note?: string; author?: string },
): Promise<Task> {
  if (USE_API) return apiClient.resubmitDeliverable(taskId, deliverableId, input);
  const t = demoFindTask(taskId);
  if (t.status !== 'delivered') throw new Error(`仅「待验收」阶段可重新提交，当前为「${t.status}」`);
  const d = (t.deliverables ?? []).find((x) => x.id === deliverableId);
  if (!d) throw new Error('交付物不存在');
  const now = new Date().toISOString();
  d.versions = d.versions ?? [];
  d.versions.push({
    id: localId('v'),
    url: input.url,
    createdAt: now,
    note: input.note,
    author: input.author ?? '飞手',
    status: d.status,
  });
  d.url = input.url;
  d.note = input.note ?? d.note;
  d.status = 'pending';
  return t;
}
