/**
 * PostGIS 初始化迁移（幂等，可重复执行）。
 * 由 DatabaseService 在连接成功后自动执行，完成：启用 postgis → 建表 → 触发器维护 geom → 索引 → 种子数据。
 * 表结构以"内存种子数据"为单一事实来源，未来可由 ORM 接管。
 */
export const INIT_SQL = /* sql */ `
-- 1) 启用 PostGIS 扩展
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2) 飞手表（geometry(Point,4326) + 触发器自动维护）
CREATE TABLE IF NOT EXISTS pilots (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  avatar_url    TEXT,
  city          TEXT NOT NULL,
  region        TEXT NOT NULL,
  country       TEXT NOT NULL,
  latitude      DOUBLE PRECISION NOT NULL,
  longitude     DOUBLE PRECISION NOT NULL,
  geom          geometry(Point, 4326) NOT NULL,
  industries    TEXT[] NOT NULL DEFAULT '{}',
  fleet         TEXT[] NOT NULL DEFAULT '{}',
  verification  TEXT NOT NULL DEFAULT 'pending',
  trust_token   TEXT,
  rating        DOUBLE PRECISION NOT NULL DEFAULT 0,
  review_count  INTEGER NOT NULL DEFAULT 0,
  completed_tasks INTEGER NOT NULL DEFAULT 0,
  response_mins INTEGER NOT NULL DEFAULT 60,
  hourly_rate   INTEGER NOT NULL DEFAULT 0,
  bio           TEXT NOT NULL DEFAULT '',
  portfolio     JSONB NOT NULL DEFAULT '[]'::jsonb,
  joined_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3) 任务表（同样带空间列，为"附近任务"预留）
CREATE TABLE IF NOT EXISTS tasks (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  industry    TEXT NOT NULL,
  city        TEXT NOT NULL,
  region      TEXT NOT NULL,
  country     TEXT NOT NULL,
  latitude    DOUBLE PRECISION NOT NULL,
  longitude   DOUBLE PRECISION NOT NULL,
  geom        geometry(Point, 4326) NOT NULL,
  deadline    TIMESTAMPTZ,
  budget      INTEGER NOT NULL DEFAULT 0,
  budget_type TEXT NOT NULL DEFAULT 'fixed',
  status      TEXT NOT NULL DEFAULT 'open',
  escrow      TEXT NOT NULL DEFAULT 'none',
  poster_id   TEXT NOT NULL,
  pilot_id    TEXT,
  required_deliverables TEXT[] NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  radius_meters INTEGER
);

-- 4) 评价表
CREATE TABLE IF NOT EXISTS reviews (
  id         TEXT PRIMARY KEY,
  task_id    TEXT NOT NULL,
  pilot_id   TEXT NOT NULL,
  author_name TEXT NOT NULL,
  rating     INTEGER NOT NULL DEFAULT 5,
  comment    TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  dims_quality    INTEGER,
  dims_punctuality INTEGER,
  dims_communication INTEGER
);

-- 5) 触发器：插入/更新经纬度时自动同步 geom（避免双写不一致）
CREATE OR REPLACE FUNCTION set_geom_from_latlng() RETURNS trigger AS $$
BEGIN
  NEW.geom := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS pilots_geom_trg ON pilots;
CREATE TRIGGER pilots_geom_trg BEFORE INSERT OR UPDATE OF latitude, longitude
  ON pilots FOR EACH ROW EXECUTE FUNCTION set_geom_from_latlng();

DROP TRIGGER IF EXISTS tasks_geom_trg ON tasks;
CREATE TRIGGER tasks_geom_trg BEFORE INSERT OR UPDATE OF latitude, longitude
  ON tasks FOR EACH ROW EXECUTE FUNCTION set_geom_from_latlng();

-- 6) 空间索引（GiST）+ 常用索引，保证 ST_DWithin 走索引
CREATE INDEX IF NOT EXISTS pilots_geom_idx ON pilots USING GIST (geom);
CREATE INDEX IF NOT EXISTS pilots_city_idx ON pilots (city);
CREATE INDEX IF NOT EXISTS pilots_industry_idx ON pilots USING GIN (industries);
CREATE INDEX IF NOT EXISTS tasks_geom_idx ON tasks USING GIST (geom);
CREATE INDEX IF NOT EXISTS tasks_city_idx ON tasks (city);

-- 7) 种子数据（幂等：冲突则跳过）
INSERT INTO pilots (id, name, city, region, country, latitude, longitude, industries, fleet, verification, trust_token, rating, review_count, completed_tasks, response_mins, hourly_rate, bio, portfolio, joined_at) VALUES
  ('p-1001','李航','深圳','广东','中国',22.5431,114.0579,ARRAY['mapping','inspection'],ARRAY['DJI Mavic 3 Enterprise','DJI Matrice 350 RTK'],'trusted','TW-7F3A9C',4.9,212,340,12,480,'8 年测绘与电力巡检经验，持有 CAAC 超视距执照。','[]'::jsonb,'2021-03-12T00:00:00.000Z'),
  ('p-1002','王璐','北京','北京','中国',39.9042,116.4074,ARRAY['cinema','realestate'],ARRAY['DJI Inspire 3','DJI Mavic 3 Cine'],'verified',NULL,4.8,156,198,20,600,'影视航拍导演，服务多家地产与汽车品牌。','[]'::jsonb,'2020-09-01T00:00:00.000Z'),
  ('p-1003','陈松','成都','四川','中国',30.5728,104.0668,ARRAY['agriculture','environment'],ARRAY['DJI Agras T50','DJI Mavic 3M'],'verified',NULL,4.7,98,145,35,360,'农业植保与遥感监测，服务川渝地区 5 万亩农田。','[]'::jsonb,'2022-01-15T00:00:00.000Z'),
  ('p-1004','赵敏','上海','上海','中国',31.2304,121.4737,ARRAY['mapping','realestate'],ARRAY['DJI Matrice 350 RTK','DJI Mavic 3 Enterprise'],'trusted','TW-2B8D11',4.95,301,420,9,520,'城市更新与施工进度航测专家。','[]'::jsonb,'2019-06-20T00:00:00.000Z'),
  ('p-1005','周野','杭州','浙江','中国',30.2741,120.1551,ARRAY['inspection','security'],ARRAY['DJI Matrice 30T','DJI Mavic 3T'],'verified',NULL,4.6,74,110,28,440,'应急搜救与园区安防巡检，支持热成像夜视。','[]'::jsonb,'2022-11-02T00:00:00.000Z'),
  ('p-1006','吴桐','广州','广东','中国',23.1291,113.2644,ARRAY['mapping','environment'],ARRAY['DJI Matrice 350 RTK','DJI Mavic 3M'],'verified',NULL,4.75,132,176,18,470,'环保遥感与水体监测。','[]'::jsonb,'2021-08-09T00:00:00.000Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO tasks (id, title, description, industry, city, region, country, latitude, longitude, deadline, budget, budget_type, status, escrow, poster_id, pilot_id, required_deliverables, created_at, radius_meters) VALUES
  ('t-2001','深圳湾跨海桥定期巡检','桥梁拉索与桥面 quarterly 巡检，输出热成像缺陷报告。','inspection','深圳','广东','中国',22.48,113.93,'2026-08-15T00:00:00.000Z',18000,'fixed','open','none','u-9001',NULL,ARRAY['orthomosaic','thermal','report'],'2026-07-20T00:00:00.000Z',3000),
  ('t-2002','北京通州新城 50 公顷地形测绘','城市规划 1:500 正射影像与 DEM。','mapping','北京','北京','中国',39.89,116.66,'2026-09-01T00:00:00.000Z',42000,'fixed','open','none','u-9002',NULL,ARRAY['orthomosaic','mesh'],'2026-07-18T00:00:00.000Z',800),
  ('t-2003','成都周边茶园变量施药','2000 亩茶园春季植保。','agriculture','成都','四川','中国',30.6,103.9,'2026-08-05T00:00:00.000Z',26000,'fixed','matched','funded','u-9003','p-1003',ARRAY['orthomosaic','thermal'],'2026-07-10T00:00:00.000Z',5000),
  ('t-2004','上海陆家嘴写字楼营销航拍','4K 环绕运镜 + 实景三维。','realestate','上海','上海','中国',31.24,121.5,NULL,12000,'fixed','open','none','u-9004',NULL,ARRAY['video','mesh'],'2026-07-22T00:00:00.000Z',1000),
  ('t-2005','杭州亚运场馆应急疏散演练航拍','夜间安防巡飞 + 热成像。','security','杭州','浙江','中国',30.23,120.16,'2026-08-20T00:00:00.000Z',9000,'fixed','open','none','u-9005',NULL,ARRAY['thermal','video','report'],'2026-07-15T00:00:00.000Z',1500),
  ('t-2006','广州河涌环保遥感监测','两期影像比对识别排污口。','environment','广州','广东','中国',23.13,113.26,'2026-09-10T00:00:00.000Z',15000,'fixed','open','none','u-9006',NULL,ARRAY['orthomosaic','report'],'2026-07-12T00:00:00.000Z',2000)
ON CONFLICT (id) DO NOTHING;

INSERT INTO reviews (id, task_id, pilot_id, author_name, rating, comment, created_at, dims_quality, dims_punctuality, dims_communication) VALUES
  ('r-1','t-2001','p-1001','某能源集团',5,'热成像缺陷定位精准，报告专业。','2026-06-30T00:00:00.000Z',5,5,5),
  ('r-2','t-2004','p-1002','某地产公司',5,'运镜稳定，交付快。','2026-06-18T00:00:00.000Z',5,4,5)
ON CONFLICT (id) DO NOTHING;
`;
