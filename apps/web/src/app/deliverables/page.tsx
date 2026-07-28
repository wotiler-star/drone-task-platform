import type { Metadata } from 'next';
import { DeliverablesCenter } from '@/components/DeliverablesCenter';

export const metadata: Metadata = {
  title: '成果中心 · 云翼接单',
  description: '我的无人机数据资产：跨订单汇总所有已交付成果，在线预览正射影像、热成像、3D 模型、点云与报告。',
};

export default function DeliverablesPage() {
  return <DeliverablesCenter />;
}
