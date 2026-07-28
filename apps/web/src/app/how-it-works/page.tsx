import Link from 'next/link';
import type { Metadata } from 'next';
import { SITE, INDUSTRIES } from '@/config/site';

export const metadata: Metadata = {
  title: '如何运作',
  description: '云翼接单平台的运作流程：发布任务、AI 撮合合规飞手、担保托管支付、地图化作业、在线数据交付与验收放款。',
  alternates: { canonical: '/how-it-works' },
};

const STEPS = [
  { n: '01', icon: '📝', t: '发布任务', d: '选择行业、填写地点与预算、地图圈选作业范围，明确交付物（正射/3D/热图/报告）。' },
  { n: '02', icon: '🤖', t: 'AI 智能撮合', d: '系统综合距离、行业匹配、评分、响应速度与合规等级，给出可解释的最优飞手推荐。' },
  { n: '03', icon: '🛡️', t: '合规核验', d: '飞手执照/身份/设备三重验证，获数字信任令牌，发布方可扫码公开核验。' },
  { n: '04', icon: '💳', t: '担保托管', d: '款项进入托管账户，飞手安心执行，验收通过后系统自动放款，纠纷由平台仲裁。' },
  { n: '05', icon: '🗺️', t: '地图化作业', d: '任务范围可视化，附近飞手实时可见，作业轨迹与进度在线跟踪。' },
  { n: '06', icon: '📊', t: '数据交付验收', d: '飞手在线交付影像/模型/报告，发布方协作审阅标注，确认后放款完成闭环。' },
];

export default function HowItWorksPage() {
  return (
    <div className="section">
      <div className="container-page">
        <h1 className="text-center text-3xl font-bold text-ink-900 sm:text-4xl">云翼接单如何运作</h1>
        <p className="mx-auto mt-3 max-w-2xl text-center text-ink-700">
          复刻全球头部无人机平台的成熟闭环：从发布到交付，合规、担保、数据全链路在线。
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="card relative p-6">
              <span className="absolute right-4 top-4 text-3xl font-black text-brand-100">{s.n}</span>
              <div className="text-3xl">{s.icon}</div>
              <h3 className="mt-3 text-lg font-semibold text-ink-900">{s.t}</h3>
              <p className="mt-2 text-sm text-ink-500">{s.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 card bg-white p-8">
          <h2 className="text-xl font-bold text-ink-900">覆盖行业</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {INDUSTRIES.map((i) => (
              <div key={i.key} className="rounded-lg bg-bg p-4">
                <div className="text-xl">{i.icon}</div>
                <div className="mt-1 font-medium text-ink-900">{i.label}</div>
                <div className="text-xs text-ink-500">{i.blurb}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 text-center">
          <Link href="/tasks" className="btn-primary">立即发布任务</Link>
        </div>
      </div>
    </div>
  );
}
