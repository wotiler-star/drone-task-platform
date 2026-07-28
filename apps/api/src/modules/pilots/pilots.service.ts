import { Injectable, NotFoundException } from '@nestjs/common';
import type { Pilot, NearbyPilot, Paginated, Industry } from '@drone/shared';
import { CreatePilotDto } from './dtos/create-pilot.dto';
import { PilotsRepository, PilotQuery } from './pilots.repository';

@Injectable()
export class PilotsService {
  constructor(private readonly repo: PilotsRepository) {}

  findAll(q: PilotQuery): Promise<Paginated<Pilot>> {
    return this.repo.findAll(q);
  }

  async findOne(id: string): Promise<Pilot> {
    const p = await this.repo.findOne(id);
    if (!p) throw new NotFoundException('飞手不存在');
    return p;
  }

  async findOneOrNull(id: string): Promise<Pilot | null> {
    return this.repo.findOne(id);
  }

  create(dto: CreatePilotDto): Promise<Pilot> {
    return this.repo.create(dto);
  }

  /** 附近飞手空间查询（PostGIS 优先，haversine 降级） */
  findNearby(
    point: { lat: number; lng: number },
    radiusMeters: number,
    opts: { industry?: Industry; limit?: number } = {},
  ): Promise<NearbyPilot[]> {
    return this.repo.findNearby(point, radiusMeters, opts);
  }

  /** 全部飞手（供撮合/统计） */
  listAll(): Promise<Pilot[]> {
    return this.repo.listAll();
  }
}
