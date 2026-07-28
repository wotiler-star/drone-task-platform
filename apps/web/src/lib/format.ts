import type { DeliverableType, VerificationStatus } from '@drone/shared';

export function formatPrice(n: number): string {
  return '¥' + n.toLocaleString('zh-CN');
}

export const DELIVERABLE_LABELS: Record<DeliverableType, string> = {
  orthomosaic: '2D 正射影像',
  pointcloud: '点云',
  mesh: '3D 网格模型',
  thermal: '热成像/热力图',
  video: '视频',
  report: '在线报告',
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  unverified: '未验证',
  pending: '验证中',
  verified: '已验证',
  trusted: '可信验证',
};

export function stars(rating: number): string {
  const full = Math.round(rating);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}
