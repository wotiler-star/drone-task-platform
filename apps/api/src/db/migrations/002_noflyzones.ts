/**
 * 禁飞区 / 空域限制区迁移（幂等，可重复执行）。
 * 由 DatabaseService 在连接成功后自动执行：启用 postgis → 建 no_fly_zones 表 → GiST 索引。
 * 多边形以 geometry(Geometry,4326) 存储，支持 Polygon / MultiPolygon；
 * 种子数据由 NoFlyZonesService.ensureSeed 经 ST_GeomFromGeoJSON 写入（见 noflyzones.repository）。
 */
export const INIT_SQL_2 = /* sql */ `
-- 1) 确保 PostGIS 扩展可用
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2) 禁飞区表（多边形几何 + 元数据）
CREATE TABLE IF NOT EXISTS no_fly_zones (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  type            TEXT NOT NULL,
  level           TEXT NOT NULL,
  city            TEXT NOT NULL,
  source          TEXT,
  note            TEXT,
  radius_meters   INTEGER,
  geom            geometry(Geometry, 4326) NOT NULL,
  effective_from  TIMESTAMPTZ,
  effective_to    TIMESTAMPTZ,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3) 空间索引（GiST，保证 ST_DWithin 走索引）+ 常用属性索引
CREATE INDEX IF NOT EXISTS no_fly_zones_geom_idx ON no_fly_zones USING GIST (geom);
CREATE INDEX IF NOT EXISTS no_fly_zones_city_idx ON no_fly_zones (city);
CREATE INDEX IF NOT EXISTS no_fly_zones_type_idx ON no_fly_zones (type);
CREATE INDEX IF NOT EXISTS no_fly_zones_level_idx ON no_fly_zones (level);
`;
