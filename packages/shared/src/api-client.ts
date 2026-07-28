/**
 * 轻量 API 客户端基类（Web 与未来 App 复用）。
 * API 优先：所有端通过同一契约访问后端，便于后端演进为微服务、App 直接复用。
 */
import type { Paginated, Pilot, Task, MatchScore, Review, NearbyPilot, Industry, NoFlyZone, DeliverableInput, DeliverableStatus } from './types';

export interface ApiClientOptions {
  baseUrl?: string;
  /** 在 SSR/构建期可注入静态数据回退（见 web 的 mock 层） */
  fetchImpl?: typeof fetch;
}

export class ApiClient {
  readonly baseUrl: string;
  private fetchImpl: typeof fetch;

  constructor(opts: ApiClientOptions = {}) {
    this.baseUrl = opts.baseUrl ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
    this.fetchImpl = opts.fetchImpl ?? (globalThis.fetch?.bind(globalThis) as typeof fetch);
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
    if (!res.ok) {
      throw new Error(`API ${res.status}: ${await res.text().catch(() => res.statusText)}`);
    }
    return (await res.json()) as T;
  }

  // ---- Pilots ----
  listPilots(params?: Record<string, string | number>): Promise<Paginated<Pilot>> {
    const q = params ? '?' + new URLSearchParams(params as Record<string, string>) : '';
    return this.request<Paginated<Pilot>>(`/pilots${q}`);
  }
  getPilot(id: string): Promise<Pilot> {
    return this.request<Pilot>(`/pilots/${id}`);
  }

  /** 附近飞手（PostGIS 空间查询；geography 以米计） */
  nearbyPilots(
    lat: number,
    lng: number,
    radiusMeters: number,
    opts: { industry?: Industry; limit?: number } = {},
  ): Promise<NearbyPilot[]> {
    const q = new URLSearchParams({
      near: `${lat},${lng}`,
      radius: String(radiusMeters),
    });
    if (opts.industry) q.set('industry', opts.industry);
    if (opts.limit) q.set('limit', String(opts.limit));
    return this.request<NearbyPilot[]>(`/search?${q.toString()}`);
  }

  // ---- Tasks ----
  listTasks(params?: Record<string, string | number>): Promise<Paginated<Task>> {
    const q = params ? '?' + new URLSearchParams(params as Record<string, string>) : '';
    return this.request<Paginated<Task>>(`/tasks${q}`);
  }
  getTask(id: string): Promise<Task> {
    return this.request<Task>(`/tasks/${id}`);
  }
  createTask(body: unknown): Promise<Task> {
    return this.request<Task>('/tasks', { method: 'POST', body: JSON.stringify(body) });
  }

  // ---- No-Fly Zones（PostGIS 多边形空间查询；geography 以米计） ----
  listNoFlyZones(params: {
    near?: [number, number]; // [lat, lng]
    radius?: number; // 米
    city?: string;
    type?: string;
    level?: string;
  } = {}): Promise<NoFlyZone[]> {
    const q = new URLSearchParams();
    if (params.near) q.set('near', `${params.near[0]},${params.near[1]}`);
    if (params.radius != null) q.set('radius', String(params.radius));
    if (params.city) q.set('city', params.city);
    if (params.type) q.set('type', params.type);
    if (params.level) q.set('level', params.level);
    const qs = q.toString();
    return this.request<NoFlyZone[]>(`/no-fly-zones${qs ? `?${qs}` : ''}`);
  }

  // ---- Matching ----
  match(taskId: string): Promise<MatchScore[]> {
    return this.request<MatchScore[]>(`/matching/${taskId}`);
  }

  // ---- Reviews ----
  listReviews(pilotId: string): Promise<Review[]> {
    return this.request<Review[]>(`/reviews?pilotId=${pilotId}`);
  }

  // ---- Orders / 履约闭环 ----
  acceptOrder(taskId: string, pilotId: string): Promise<Task> {
    return this.request<Task>(`/orders/${taskId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ pilotId }),
    });
  }
  startOrder(taskId: string): Promise<Task> {
    return this.request<Task>(`/orders/${taskId}/start`, { method: 'POST' });
  }
  submitOrder(taskId: string, deliverables: DeliverableInput[]): Promise<Task> {
    return this.request<Task>(`/orders/${taskId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ deliverables }),
    });
  }
  completeOrder(taskId: string): Promise<Task> {
    return this.request<Task>(`/orders/${taskId}/complete`, { method: 'POST' });
  }
  disputeOrder(taskId: string, reason?: string): Promise<Task> {
    return this.request<Task>(`/orders/${taskId}/dispute`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason ?? '' }),
    });
  }
  cancelOrder(taskId: string): Promise<Task> {
    return this.request<Task>(`/orders/${taskId}/cancel`, { method: 'POST' });
  }
  /** 逐件验收/退回交付物（发布方） */
  acceptDeliverable(taskId: string, deliverableId: string, status: DeliverableStatus): Promise<Task> {
    return this.request<Task>(`/orders/${taskId}/deliverables/${deliverableId}`, {
      method: 'POST',
      body: JSON.stringify({ deliverableId, status }),
    });
  }
  /** 在交付物上新增协作标注（发布方 / 飞手） */
  addAnnotation(
    taskId: string,
    deliverableId: string,
    input: { text: string; x: number; y: number; author: string; view?: { rx: number; ry: number } },
  ): Promise<Task> {
    return this.request<Task>(`/orders/${taskId}/deliverables/${deliverableId}/annotations`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
  /** 飞手退回后重新提交版本（追加 versions，并将该交付物重置为待验收） */
  resubmitDeliverable(
    taskId: string,
    deliverableId: string,
    input: { url: string; note?: string; author?: string },
  ): Promise<Task> {
    return this.request<Task>(`/orders/${taskId}/deliverables/${deliverableId}/resubmit`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
  /** 我的订单：按飞手 / 发布方 / 状态筛选 */
  listOrders(params: { pilotId?: string; posterId?: string; status?: string } = {}): Promise<Task[]> {
    const q = new URLSearchParams();
    if (params.pilotId) q.set('pilotId', params.pilotId);
    if (params.posterId) q.set('posterId', params.posterId);
    if (params.status) q.set('status', params.status);
    const qs = q.toString();
    return this.request<Task[]>(`/orders${qs ? `?${qs}` : ''}`);
  }
}

export const apiClient = new ApiClient();
