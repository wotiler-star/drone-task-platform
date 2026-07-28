import { Injectable, NotFoundException } from '@nestjs/common';
import { StoreService } from '../../common/store.service';
import { DatabaseService } from '../../common/database.service';
import type { Pilot, NearbyPilot, Paginated, Industry } from '@drone/shared';
import { CreatePilotDto } from './dtos/create-pilot.dto';

export interface PilotQuery {
  city?: string;
  industry?: string;
  page?: number;
}

/** 弧度地球半径（米） */
const R_EARTH = 6371000;

/** haversine 距离（米）—— 数据库不可用时的降级实现，便于与 PostGIS ST_Distance 对照验证 */
function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 数据库行 → Pilot（snake_case → camelCase） */
function rowToPilot(r: Record<string, unknown>): Pilot {
  const portfolio = r.portfolio;
  return {
    id: String(r.id),
    name: String(r.name),
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    city: String(r.city),
    region: String(r.region),
    country: String(r.country),
    location: { lat: Number(r.latitude), lng: Number(r.longitude) },
    industries: (r.industries as Industry[] | null) ?? [],
    fleet: (r.fleet as string[] | null) ?? [],
    verification: (r.verification as Pilot['verification']) ?? 'pending',
    trustToken: r.trust_token ? String(r.trust_token) : undefined,
    rating: Number(r.rating),
    reviewCount: Number(r.review_count),
    completedTasks: Number(r.completed_tasks),
    responseMins: Number(r.response_mins),
    hourlyRate: Number(r.hourly_rate),
    bio: String(r.bio ?? ''),
    portfolio: Array.isArray(portfolio)
      ? (portfolio as Pilot['portfolio'])
      : portfolio
        ? (JSON.parse(String(portfolio)) as Pilot['portfolio'])
        : [],
    joinedAt: r.joined_at ? new Date(String(r.joined_at)).toISOString() : new Date().toISOString(),
  };
}

/**
 * 飞手仓储：数据库优先（PostGIS），否则降级内存 + haversine。
 * 这是"附近飞手"空间查询的统一入口——地理计算逻辑只在此处，便于后端平滑演进微服务。
 */
@Injectable()
export class PilotsRepository {
  constructor(
    private readonly store: StoreService,
    private readonly db: DatabaseService,
  ) {}

  /** 全部飞手（供撮合/统计），DB 优先 */
  async listAll(): Promise<Pilot[]> {
    if (this.db.isEnabled()) {
      const rows = await this.db.query<Record<string, unknown>>('SELECT * FROM pilots ORDER BY rating DESC');
      return rows.map(rowToPilot);
    }
    return [...this.store.pilots];
  }

  async findAll(q: PilotQuery): Promise<Paginated<Pilot>> {
    const page = q.page ?? 1;
    const pageSize = 12;
    if (this.db.isEnabled()) {
      const where: string[] = [];
      const params: unknown[] = [];
      if (q.city) {
        params.push(q.city);
        where.push(`city = $${params.length}`);
      }
      if (q.industry) {
        params.push(q.industry);
        where.push(`industries && ARRAY[$${params.length}]`);
      }
      const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const totalRows = await this.db.query<{ c: string }>(
        `SELECT count(*)::text AS c FROM pilots ${w}`,
        params,
      );
      const total = Number(totalRows[0]?.c ?? 0);
      params.push(pageSize);
      const pLimit = `$${params.length}`;
      params.push((page - 1) * pageSize);
      const pOffset = `$${params.length}`;
      const rows = await this.db.query<Record<string, unknown>>(
        `SELECT * FROM pilots ${w} ORDER BY rating DESC LIMIT ${pLimit} OFFSET ${pOffset}`,
        params,
      );
      return { items: rows.map(rowToPilot), total, page, pageSize };
    }
    let list = [...this.store.pilots];
    if (q.city) list = list.filter((p) => p.city === q.city);
    if (q.industry) list = list.filter((p) => p.industries.includes(q.industry as Industry));
    const start = (page - 1) * pageSize;
    return { items: list.slice(start, start + pageSize), total: list.length, page, pageSize };
  }

  async findOne(id: string): Promise<Pilot | null> {
    if (this.db.isEnabled()) {
      const rows = await this.db.query<Record<string, unknown>>('SELECT * FROM pilots WHERE id = $1', [id]);
      return rows[0] ? rowToPilot(rows[0]) : null;
    }
    return this.store.pilots.find((p) => p.id === id) ?? null;
  }

  async create(dto: CreatePilotDto): Promise<Pilot> {
    const pilot: Pilot = {
      id: this.store.nextId('p'),
      name: dto.name,
      city: dto.city,
      region: dto.region,
      country: dto.country,
      location: { lat: dto.lat, lng: dto.lng },
      industries: dto.industries as Pilot['industries'],
      fleet: dto.fleet,
      verification: 'pending',
      rating: 0,
      reviewCount: 0,
      completedTasks: 0,
      responseMins: 60,
      hourlyRate: dto.hourlyRate,
      bio: dto.bio,
      portfolio: [],
      joinedAt: new Date().toISOString(),
    };
    if (this.db.isEnabled()) {
      await this.db.query(
        `INSERT INTO pilots
          (id, name, avatar_url, city, region, country, latitude, longitude, industries, fleet, verification, trust_token, rating, review_count, completed_tasks, response_mins, hourly_rate, bio, portfolio, joined_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
        [
          pilot.id, pilot.name, pilot.avatarUrl ?? null, pilot.city, pilot.region, pilot.country,
          pilot.location.lat, pilot.location.lng, pilot.industries, pilot.fleet, pilot.verification,
          pilot.trustToken ?? null, pilot.rating, pilot.reviewCount, pilot.completedTasks,
          pilot.responseMins, pilot.hourlyRate, pilot.bio, JSON.stringify(pilot.portfolio), pilot.joinedAt,
        ],
      );
    } else {
      this.store.pilots.push(pilot);
    }
    return pilot;
  }

  /**
   * 附近飞手空间查询。
   * - 数据库可用：PostGIS ST_DWithin + ST_Distance，geography 投影（米）。走 GiST 索引，海量数据高效。
   * - 数据库不可用：haversine 回退（小数据量足够，保证功能可用）。
   * @param point 查询中心 {lat,lng}
   * @param radiusMeters 半径（米）
   * @param industry 可选行业过滤
   * @param limit 返回数量
   */
  async findNearby(
    point: { lat: number; lng: number },
    radiusMeters: number,
    opts: { industry?: Industry; limit?: number } = {},
  ): Promise<NearbyPilot[]> {
    const limit = opts.limit ?? 8;

    if (this.db.isEnabled()) {
      const params: unknown[] = [point.lat, point.lng, radiusMeters];
      let industryClause = '';
      if (opts.industry) {
        params.push(opts.industry);
        industryClause = `AND industries && ARRAY[$${params.length}]`;
      }
      params.push(limit);
      const pLimit = `$${params.length}`;
      const rows = await this.db.query<Record<string, unknown>>(
        `SELECT *,
            ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography) AS distance_meters
         FROM pilots
         WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography, $3)
           ${industryClause}
         ORDER BY distance_meters
         LIMIT ${pLimit}`,
        params,
      );
      return rows.map((r) => ({
        ...rowToPilot(r),
        distanceMeters: Math.round(Number(r.distance_meters)),
      }));
    }

    // 降级：内存 + haversine
    return [...this.store.pilots]
      .map((p) => ({ p, d: haversine(point, p.location) }))
      .filter((x) => x.d <= radiusMeters)
      .filter((x) => (opts.industry ? x.p.industries.includes(opts.industry) : true))
      .sort((a, b) => a.d - b.d)
      .slice(0, limit)
      .map((x) => ({ ...x.p, distanceMeters: Math.round(x.d) }));
  }
}
