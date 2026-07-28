import { Injectable, NotFoundException } from '@nestjs/common';
import { StoreService } from '../../common/store.service';
import { PilotsService } from '../pilots/pilots.service';
import type { MatchScore } from '@drone/shared';

const R_EARTH = 6371000;

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

@Injectable()
export class MatchingService {
  constructor(
    private readonly store: StoreService,
    private readonly pilots: PilotsService,
  ) {}

  /** 复刻 AI 智能撮合：多因子可解释评分（含空间距离加权） */
  async match(taskId: string): Promise<MatchScore[]> {
    const task = this.store.tasks.find((t) => t.id === taskId);
    if (!task) throw new NotFoundException('任务不存在');

    const all = await this.pilots.listAll();
    const radius = task.radiusMeters ?? 5000;

    return all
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
        // 空间距离加权：在任务半径内给予加成，超出则轻微减分
        const d = haversine(task.location, p.location);
        if (d <= radius) {
          score += 10;
          reasons.push(`距任务 ${Math.round((d / 1000) * 10) / 10} 公里内，可快速抵达`);
        } else {
          score -= 5;
        }
        return { pilotId: p.id, score: Math.min(100, Math.max(0, score)), reasons };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }
}
