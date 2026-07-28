import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../common/database.service';
import { seedNoFlyZones } from '@drone/shared';
import type { NoFlyZone } from '@drone/shared';
import type { UpsertNoFlyZoneDto } from './dtos/no-fly-zone.dto';

export interface NoFlyZoneFilter {
  type?: string;
  level?: string;
  city?: string;
}

const R_EARTH = 6371000;
function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 行 → NoFlyZone（geography 投影 + ST_AsGeoJSON 还原多边形坐标） */
function rowToZone(r: Record<string, unknown>): NoFlyZone {
  const geojson = r.geojson ? JSON.parse(String(r.geojson)) : undefined;
  return {
    id: String(r.id),
    name: String(r.name),
    type: r.type as NoFlyZone['type'],
    level: r.level as NoFlyZone['level'],
    city: String(r.city),
    source: r.source ? String(r.source) : undefined,
    note: r.note ? String(r.note) : undefined,
    radiusMeters: r.radius_meters != null ? Number(r.radius_meters) : undefined,
    center:
      r.center_lat != null && r.center_lng != null
        ? { lat: Number(r.center_lat), lng: Number(r.center_lng) }
        : undefined,
    geometry: geojson?.coordinates,
    updatedAt: r.updated_at ? new Date(String(r.updated_at)).toISOString() : undefined,
  };
}

function buildFilterClause(filters: NoFlyZoneFilter, params: unknown[]): string {
  const where: string[] = [];
  if (filters.type) {
    params.push(filters.type);
    where.push(`type = $${params.length}`);
  }
  if (filters.level) {
    params.push(filters.level);
    where.push(`level = $${params.length}`);
  }
  if (filters.city) {
    params.push(filters.city);
    where.push(`city = $${params.length}`);
  }
  return where.length ? `AND ${where.join(' AND ')}` : '';
}

/**
 * 禁飞区仓储：数据库优先（PostGIS 多边形，geography 以米计，GiST 索引），
 * 否则降级到共享种子（圆表达）内存计算。所有地理计算集中于此，便于后端演进微服务。
 */
@Injectable()
export class NoFlyZonesRepository {
  private readonly logger = new Logger(NoFlyZonesRepository.name);
  private local: NoFlyZone[] = seedNoFlyZones.map((z) => ({ ...z }));

  constructor(private readonly db: DatabaseService) {}

  /** 表为空时用共享种子写入多边形（幂等） */
  async ensureSeed(): Promise<void> {
    if (!this.db.isEnabled()) return;
    try {
      const rows = await this.db.query<{ c: string }>('SELECT count(*)::text AS c FROM no_fly_zones');
      if (Number(rows[0]?.c ?? 0) > 0) return;
      for (const z of seedNoFlyZones) {
        await this.upsert({ ...z } as UpsertNoFlyZoneDto);
      }
      this.logger.log(`✅ 已写入 ${seedNoFlyZones.length} 个禁飞区多边形种子（PostGIS）。`);
    } catch (err) {
      this.logger.warn(`禁飞区种子写入跳过：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  /** 附近/相交禁飞区（ST_DWithin：多边形在 radius 米内即视为与任务范围相交） */
  async findNear(
    lat: number,
    lng: number,
    radiusMeters: number,
    filters: NoFlyZoneFilter = {},
  ): Promise<NoFlyZone[]> {
    if (this.db.isEnabled()) {
      const params: unknown[] = [lat, lng, radiusMeters];
      const filter = buildFilterClause(filters, params);
      const rows = await this.db.query<Record<string, unknown>>(
        `SELECT id, name, type, level, city, source, note, radius_meters,
                ST_AsGeoJSON(geom) AS geojson,
                ST_X(ST_Centroid(geom)) AS center_lng,
                ST_Y(ST_Centroid(geom)) AS center_lat,
                updated_at
         FROM no_fly_zones
         WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography, $3)
           ${filter}
         ORDER BY ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography)`,
        params,
      );
      return rows.map(rowToZone);
    }
    // 降级：圆近似
    return this.local
      .filter((z) => this.matchFilter(z, filters))
      .map((z) => ({ z, d: haversine({ lat, lng }, z.center!) }))
      .filter((x) => x.z.radiusMeters != null && x.d <= (x.z.radiusMeters ?? 0) + radiusMeters)
      .map((x) => ({ ...x.z }));
  }

  async list(filters: NoFlyZoneFilter = {}): Promise<NoFlyZone[]> {
    if (this.db.isEnabled()) {
      const params: unknown[] = [];
      const filter = buildFilterClause(filters, params);
      const rows = await this.db.query<Record<string, unknown>>(
        `SELECT id, name, type, level, city, source, note, radius_meters,
                ST_AsGeoJSON(geom) AS geojson,
                ST_X(ST_Centroid(geom)) AS center_lng,
                ST_Y(ST_Centroid(geom)) AS center_lat,
                updated_at
         FROM no_fly_zones ${filter}`,
        params,
      );
      return rows.map(rowToZone);
    }
    return this.local.filter((z) => this.matchFilter(z, filters)).map((z) => ({ ...z }));
  }

  async getById(id: string): Promise<NoFlyZone | null> {
    if (this.db.isEnabled()) {
      const rows = await this.db.query<Record<string, unknown>>(
        `SELECT id, name, type, level, city, source, note, radius_meters,
                ST_AsGeoJSON(geom) AS geojson,
                ST_X(ST_Centroid(geom)) AS center_lng,
                ST_Y(ST_Centroid(geom)) AS center_lat,
                updated_at
         FROM no_fly_zones WHERE id = $1`,
        [id],
      );
      return rows[0] ? rowToZone(rows[0]) : null;
    }
    return this.local.find((z) => z.id === id) ?? null;
  }

  /** upsert（圆或多边形；多边形经 ST_GeomFromGeoJSON 写入 PostGIS） */
  async upsert(dto: UpsertNoFlyZoneDto): Promise<NoFlyZone> {
    const id = dto.id || `nfz-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const geoJson = JSON.stringify({ type: 'Polygon', coordinates: dto.geometry });

    if (this.db.isEnabled()) {
      await this.db.query(
        `INSERT INTO no_fly_zones (id, name, type, level, city, source, note, radius_meters, geom, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8, ST_SetSRID(ST_GeomFromGeoJSON($9), 4326), now())
         ON CONFLICT (id) DO UPDATE SET
           name=EXCLUDED.name, type=EXCLUDED.type, level=EXCLUDED.level, city=EXCLUDED.city,
           source=EXCLUDED.source, note=EXCLUDED.note, radius_meters=EXCLUDED.radius_meters,
           geom=EXCLUDED.geom, updated_at=now()`,
        [
          id, dto.name, dto.type, dto.level, dto.city, dto.source ?? null, dto.note ?? null,
          dto.radiusMeters ?? null, geoJson,
        ],
      );
      return (await this.getById(id))!;
    }

    // 降级：内存
    const zone: NoFlyZone = {
      id, name: dto.name, type: dto.type as NoFlyZone['type'], level: dto.level as NoFlyZone['level'],
      city: dto.city, source: dto.source, note: dto.note, radiusMeters: dto.radiusMeters,
      geometry: dto.geometry, updatedAt: new Date().toISOString(),
    };
    const idx = this.local.findIndex((z) => z.id === id);
    if (idx >= 0) this.local[idx] = zone;
    else this.local.push(zone);
    return zone;
  }

  private matchFilter(z: NoFlyZone, f: NoFlyZoneFilter): boolean {
    if (f.type && z.type !== f.type) return false;
    if (f.level && z.level !== f.level) return false;
    if (f.city && z.city !== f.city) return false;
    return true;
  }
}
