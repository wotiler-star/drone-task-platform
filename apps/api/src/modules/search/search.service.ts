import { Injectable } from '@nestjs/common';
import { StoreService } from '../../common/store.service';
import type { NearbyPilot, Pilot, Task } from '@drone/shared';
import { PilotsService } from '../pilots/pilots.service';

@Injectable()
export class SearchService {
  constructor(
    private readonly store: StoreService,
    private readonly pilots: PilotsService,
  ) {}

  /** 关键词搜索（飞手 + 任务） */
  search(q: string): { pilots: Pilot[]; tasks: Task[] } {
    const kw = q.trim().toLowerCase();
    if (!kw) return { pilots: [], tasks: [] };
    const pilots = this.store.pilots.filter(
      (p) =>
        p.name.toLowerCase().includes(kw) ||
        p.city.toLowerCase().includes(kw) ||
        p.industries.some((i) => i.includes(kw)) ||
        p.fleet.some((f) => f.toLowerCase().includes(kw)),
    );
    const tasks = this.store.tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(kw) ||
        t.description.toLowerCase().includes(kw) ||
        t.city.toLowerCase().includes(kw) ||
        t.industry.includes(kw),
    );
    return { pilots, tasks };
  }

  /** 附近飞手空间查询（PostGIS，按距离升序） */
  async nearby(
    point: { lat: number; lng: number },
    radiusMeters: number,
    opts: { industry?: Pilot['industries'][number]; limit?: number } = {},
  ): Promise<NearbyPilot[]> {
    return this.pilots.findNearby(point, radiusMeters, opts);
  }
}
