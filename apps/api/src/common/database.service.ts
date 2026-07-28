import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Pool } from 'pg';
import { INIT_SQL } from '../db/migrations/001_init';
import { INIT_SQL_2 } from '../db/migrations/002_noflyzones';

/**
 * 数据库连接服务（PostGIS）。
 * - 当 DATABASE_URL 未设置或连接失败：enabled=false，上层自动降级到内存数据 + haversine，平台照常运行。
 * - 当连接成功：自动执行 001 迁移（建表 + 触发器 + 索引 + 种子数据），飞手/任务即由 PostGIS 托管。
 */
@Injectable()
export class DatabaseService implements OnModuleInit {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: Pool | null = null;
  enabled = false;

  constructor() {
    const url = process.env.DATABASE_URL;
    if (url) {
      this.pool = new Pool({ connectionString: url, max: 10, idleTimeoutMillis: 30000 });
    }
  }

  async onModuleInit(): Promise<void> {
    if (!this.pool) {
      this.logger.warn('未配置 DATABASE_URL，使用内存数据 + haversine 空间查询（生产环境请配置 PostGIS）。');
      return;
    }
    try {
      const client = await this.pool.connect();
      try {
        await client.query('SELECT 1');
        // 幂等迁移：启用 postgis、建表、触发器、索引、种子数据
        await client.query(INIT_SQL);
        await client.query(INIT_SQL_2);
        this.enabled = true;
        this.logger.log('✅ PostGIS 已连接并完成迁移（表/索引/种子就绪）。');
      } finally {
        client.release();
      }
    } catch (err) {
      this.enabled = false;
      this.pool = null;
      this.logger.error(
        `PostGIS 连接失败，已降级到内存数据：${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /** 是否使用真实数据库（PostGIS） */
  isEnabled(): boolean {
    return this.enabled && this.pool !== null;
  }

  /** 执行查询；未启用时抛出，由调用方决定降级 */
  async query<T = unknown>(text: string, params: unknown[] = []): Promise<T[]> {
    if (!this.pool) throw new Error('database not available');
    const res = await this.pool.query(text, params);
    return res.rows as T[];
  }
}
