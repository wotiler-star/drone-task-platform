import type { Industry } from '@drone/shared';

export const SITE = {
  name: '云翼接单',
  nameEn: 'CloudWing',
  tagline: '全球飞手一键接单，合规可信、担保交易、数据直达',
  description:
    '云翼接单是面向测绘、巡检、农业、影视等行业的无人机接单与服务平台：AI 智能撮合附近飞手、资质合规验证、担保托管支付、地图化任务与在线数据交付。',
  url: 'https://www.cloudwing.example.com',
  locale: 'zh-CN',
  // 复刻竞品：开放城市矩阵，用于程序化 SEO 落地页
  cities: [
    '北京',
    '上海',
    '广州',
    '深圳',
    '成都',
    '杭州',
    '武汉',
    '西安',
    '重庆',
    '南京',
  ],
  nav: [
    { href: '/', label: '首页' },
    { href: '/tasks', label: '任务市场' },
    { href: '/pilots', label: '飞手库' },
    { href: '/orders', label: '订单中心' },
    { href: '/deliverables', label: '成果中心' },
    { href: '/tasks/new', label: '发布任务' },
    { href: '/how-it-works', label: '如何运作' },
  ],
} as const;

export interface IndustryInfo {
  key: Industry;
  label: string;
  icon: string; // emoji 占位，便于快速视觉识别（可替换为 SVG）
  blurb: string;
}

export const INDUSTRIES: IndustryInfo[] = [
  { key: 'mapping', label: '测绘与航测', icon: '🗺️', blurb: '正射影像、地形建模、土方量算' },
  { key: 'inspection', label: '设施巡检', icon: '🛰️', blurb: '电力/石油/风电/桥梁自动巡检' },
  { key: 'agriculture', label: '农业植保', icon: '🌾', blurb: '变量施药、长势监测、病虫害识别' },
  { key: 'realestate', label: '房地产与建筑', icon: '🏗️', blurb: '施工进度、实景三维、营销航拍' },
  { key: 'cinema', label: '影视航拍', icon: '🎬', blurb: '电影级稳定运镜与延时摄影' },
  { key: 'security', label: '安防与应急', icon: '🛡️', blurb: '巡查巡检、搜救、灾情评估' },
  { key: 'logistics', label: '物流配送', icon: '📦', blurb: '点对点低空配送与调度' },
  { key: 'environment', label: '环保监测', icon: '🌿', blurb: '空气质量、水体、植被遥感监测' },
];

export function industryInfo(key: Industry): IndustryInfo {
  return INDUSTRIES.find((i) => i.key === key) ?? INDUSTRIES[0];
}
