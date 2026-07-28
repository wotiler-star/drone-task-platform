import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { NoFlyZone } from '@drone/shared';
import { NoFlyZonesRepository, NoFlyZoneFilter } from './noflyzones.repository';
import type { UpsertNoFlyZoneDto, IngestBodyDto } from './dtos/no-fly-zone.dto';

@Injectable()
export class NoFlyZonesService implements OnModuleInit {
  private readonly logger = new Logger(NoFlyZonesService.name);

  constructor(private readonly repo: NoFlyZonesRepository) {}

  async onModuleInit(): Promise<void> {
    // 表为空时写入多边形种子
    await this.repo.ensureSeed();
    // 生产接入：配置 AIRSPACE_GEOJSON_URL 即拉取官方空域数据覆盖/补充种子
    const url = process.env.AIRSPACE_GEOJSON_URL;
    if (url) {
      try {
        await this.ingestFromUrl(url);
        this.logger.log(`✅ 已从 ${url} 接入空域数据。`);
      } catch (err) {
        this.logger.warn(`空域数据接入失败（已用种子兜底）：${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  findNear(lat: number, lng: number, radiusMeters: number, filters: NoFlyZoneFilter = {}) {
    return this.repo.findNear(lat, lng, radiusMeters, filters);
  }

  list(filters: NoFlyZoneFilter = {}) {
    return this.repo.list(filters);
  }

  async getById(id: string): Promise<NoFlyZone | null> {
    return this.repo.getById(id);
  }

  upsert(dto: UpsertNoFlyZoneDto): Promise<NoFlyZone> {
    return this.repo.upsert(dto);
  }

  /** 批量接入：直接数组 */
  async ingestZones(zones: UpsertNoFlyZoneDto[]): Promise<NoFlyZone[]> {
    const out: NoFlyZone[] = [];
    for (const z of zones) out.push(await this.repo.upsert(z));
    return out;
  }

  /** 标准 GeoJSON FeatureCollection 接入 */
  async ingestFeatureCollection(fc: {
    features?: Array<{ properties?: Record<string, unknown>; geometry?: { type: string; coordinates: number[][][] } }>;
  }): Promise<NoFlyZone[]> {
    const features = fc.features ?? [];
    const zones: UpsertNoFlyZoneDto[] = features
      .filter((f) => f.geometry?.type === 'Polygon' && Array.isArray(f.geometry.coordinates))
      .map((f) => {
        const p = (f.properties ?? {}) as Record<string, unknown>;
        return {
          id: typeof p.id === 'string' ? p.id : undefined,
          name: String(p.name ?? '未命名禁飞区'),
          type: (p.type as UpsertNoFlyZoneDto['type']) ?? 'airport',
          level: (p.level as UpsertNoFlyZoneDto['level']) ?? 'restricted',
          city: String(p.city ?? '未知'),
          source: p.source ? String(p.source) : 'geojson',
          note: p.note ? String(p.note) : undefined,
          radiusMeters: p.radiusMeters != null ? Number(p.radiusMeters) : undefined,
          geometry: f.geometry!.coordinates,
        };
      });
    return this.ingestZones(zones);
  }

  /** 从外部 URL 拉取 GeoJSON 并接入（生产：无人机云 / 公安空域数据源） */
  async ingestFromUrl(url: string): Promise<NoFlyZone[]> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const fc = (await res.json()) as Parameters<NoFlyZonesService['ingestFeatureCollection']>[0];
    return this.ingestFeatureCollection(fc);
  }

  /** 统一接入入口（数组 / FeatureCollection / URL） */
  async ingest(body: IngestBodyDto): Promise<NoFlyZone[]> {
    if (body.url) return this.ingestFromUrl(body.url);
    if (body.zones?.length) return this.ingestZones(body.zones);
    if (body.features) return this.ingestFeatureCollection(body.features as any);
    return [];
  }
}
