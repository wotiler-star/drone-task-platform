/**
 * 领域类型定义（Web 与未来移动 App 共享）
 * 复刻竞品核心概念：飞手合规验证、担保支付、智能撮合、地图任务、数据交付、评价体系。
 */

/** 服务行业（对应竞品：测绘/巡检/农业/影视 等） */
export type Industry =
  | 'mapping' // 测绘与航测
  | 'inspection' // 设施巡检（电力/石油/风电）
  | 'agriculture' // 农业植保
  | 'realestate' // 房地产与建筑
  | 'cinema' // 影视航拍
  | 'security' // 安防与应急
  | 'logistics' // 物流配送
  | 'environment'; // 环保与测绘

export const INDUSTRY_LABELS: Record<Industry, string> = {
  mapping: '测绘与航测',
  inspection: '设施巡检',
  agriculture: '农业植保',
  realestate: '房地产与建筑',
  cinema: '影视航拍',
  security: '安防与应急',
  logistics: '物流配送',
  environment: '环保监测',
};

/** 经纬度（复刻"附近飞手"空间查询的通用坐标类型） */
export interface LatLng {
  lat: number;
  lng: number;
}

/** 飞手资质/合规验证状态（复刻 Drone People 的"合规验证引擎 + 数字信任令牌"） */
export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'trusted';

export interface PilotLicense {
  type: string; // 如 CAAC / AOPA / FAA Part107
  number: string;
  issuedAt: string; // ISO 日期
  expiresAt: string;
}

export interface Pilot {
  id: string;
  name: string;
  avatarUrl?: string;
  city: string;
  region: string; // 省/州
  country: string;
  /** 经纬度，用于"附近飞手"空间查询（PostGIS 就绪） */
  location: { lat: number; lng: number };
  industries: Industry[];
  /** 设备/机队（复刻机队管理） */
  fleet: string[];
  verification: VerificationStatus;
  /** 数字信任令牌：可公开核验的合规凭证（扫码/链接核验） */
  trustToken?: string;
  rating: number; // 0-5
  reviewCount: number;
  completedTasks: number;
  /** 响应时长（分钟），用于撮合排序 */
  responseMins: number;
  hourlyRate: number; // 元/小时 或 项目报价基准
  bio: string;
  /** 作品集（复刻作品集展示 + 在线报告） */
  portfolio: PortfolioItem[];
  joinedAt: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  industry: Industry;
  coverUrl: string;
  /** 交付物类型（复刻数据交付：2D 正射/3D 模型/热力图） */
  deliverables: DeliverableType[];
  description: string;
}

export type DeliverableType =
  | 'orthomosaic' // 2D 正射影像
  | 'pointcloud' // 点云
  | 'mesh' // 3D 网格模型
  | 'thermal' // 热成像/热力图
  | 'video' // 视频
  | 'report'; // 在线报告

/** 任务状态机（含担保支付状态） */
export type TaskStatus =
  | 'open' // 招募中
  | 'matched' // 已撮合（飞手已接单，待开始）
  | 'in_progress' // 执行中
  | 'delivered' // 已交付待验收
  | 'completed' // 已完成（放款）
  | 'cancelled'; // 已取消

export type EscrowStatus = 'none' | 'funded' | 'released' | 'refunded' | 'disputed';

/** 交付物验收状态（复刻"数据交付 + 在线报告协作"） */
export type DeliverableStatus = 'pending' | 'accepted' | 'rejected';

/** 交付物上的协作标注（复刻"在线报告协作/批注"） */
export interface Annotation {
  id: string;
  /** 归一化坐标（0..1），与分辨率无关，便于不同尺寸画布复用 */
  x: number;
  y: number;
  text: string;
  author: string; // 标注人（发布方 / 飞手）
  createdAt: string;
  resolved?: boolean;
  color?: string;
  /** 3D 模型/点云落点时的相机姿态（rx/ry），用于在该视角下把标记"贴"回模型表面；平面类无需 */
  view?: { rx: number; ry: number };
}

/** 交付物版本（复刻"成果版本管理"：退回重做后产生新版本） */
export interface DeliverableVersion {
  id: string;
  url: string;
  createdAt: string;
  note?: string;
  author?: string; // 提交人（飞手）
  /** 该版本验收结果（用于版本时间线展示） */
  status?: DeliverableStatus;
}

/** 已提交的交付物（区别于任务要求的 requiredDeliverables） */
export interface Deliverable {
  id: string;
  type: DeliverableType; // 与 requiredDeliverables 同一枚举
  title: string;
  url: string; // 文件/资源地址（OSS/CDN）
  thumbnailUrl?: string; // 封面/缩略图
  note?: string;
  createdAt: string;
  /** 验收状态：pending 待验收 / accepted 通过 / rejected 退回重做 */
  status: DeliverableStatus;
  /** 协作标注（影像/热成像/报告/3D 模型/点云均可标注；3D 类标注带 view 视角） */
  annotations?: Annotation[];
  /** 版本历史：退回重做后追加；最新版本即当前 url */
  versions?: DeliverableVersion[];
}

/** 交付物状态中文标签 */
export const DELIVERABLE_STATUS_LABELS: Record<DeliverableStatus, string> = {
  pending: '待验收',
  accepted: '已验收',
  rejected: '已退回',
};

/** 任务状态中文标签（履约时间线用） */
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  open: '招募中',
  matched: '已接单',
  in_progress: '执行中',
  delivered: '待验收',
  completed: '已完成',
  cancelled: '已取消',
};

/** 履约动作（订单状态机驱动） */
export type OrderAction = 'accept' | 'start' | 'submit' | 'complete' | 'dispute' | 'cancel';

/** 提交交付物时的输入（不含服务端生成的字段） */
export interface DeliverableInput {
  type: DeliverableType;
  title: string;
  url: string;
  thumbnailUrl?: string;
  note?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  industry: Industry;
  city: string;
  region: string;
  country: string;
  location: { lat: number; lng: number };
  /** 期望起飞时间 / 截止日期 */
  deadline?: string;
  budget: number;
  budgetType: 'fixed' | 'hourly';
  status: TaskStatus;
  escrow: EscrowStatus;
  posterId: string; // 发布方（企业/个人）
  pilotId?: string; // 接单方
  requiredDeliverables: DeliverableType[];
  createdAt: string;
  /** 空间范围（米），用于地图圈选（复刻地图化任务） */
  radiusMeters?: number;
  /** 已提交的交付物（飞手履约后上传，区别于 requiredDeliverables） */
  deliverables?: Deliverable[];
  /** 履约时间戳 */
  assignedAt?: string; // 飞手接单
  startedAt?: string; // 开始作业
  submittedAt?: string; // 提交交付
  completedAt?: string; // 验收完成
  /** 纠纷说明（escrow=disputed 时） */
  disputeReason?: string;
}

/** 撮合结果（复刻 AI 智能撮合） */
export interface MatchScore {
  pilotId: string;
  score: number; // 0-100
  reasons: string[]; // 可解释理由，利于 GEO/信任展示
}

/** 附近飞手（复刻"附近飞手"空间查询；PostGIS ST_Distance 返回 distanceMeters） */
export interface NearbyPilot extends Pilot {
  distanceMeters: number; // 距查询中心的距离（米）
}

export interface Review {
  id: string;
  taskId: string;
  pilotId: string;
  authorName: string;
  rating: number; // 0-5
  comment: string;
  createdAt: string;
  /** 交付质量维度评分（复刻多维评价） */
  dimensions?: {
    quality: number;
    punctuality: number;
    communication: number;
  };
}

/** 分页通用结构 */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * 禁飞区 / 空域限制区（复刻竞品"合规与空域管理"特色能力）。
 * 后端以 PostGIS 多边形存储；前端同时兼容"圆"与"多边形"两种表达。
 */
export type NoFlyZoneType =
  | 'airport' // 机场净空保护区
  | 'city_center' // 城市核心禁飞区
  | 'military' // 军事管理区
  | 'nature_reserve'; // 自然保护核心区

export type NoFlyZoneLevel = 'restricted' | 'caution';

export interface NoFlyZone {
  id: string;
  name: string;
  type: NoFlyZoneType;
  level: NoFlyZoneLevel;
  city: string;
  note?: string;
  /** 数据来源（如 uom / public-security / demo-polygon），用于 GEO 与可信展示 */
  source?: string;
  /** 圆表达（与旧种子兼容，降级 / 前端回退计算使用） */
  center?: { lat: number; lng: number };
  radiusMeters?: number;
  /** 多边形表达（GeoJSON Polygon coordinates：number[][][]，外环 + 可选孔洞；单环为 [lng,lat][]） */
  geometry?: number[][][];
  updatedAt?: string;
}
