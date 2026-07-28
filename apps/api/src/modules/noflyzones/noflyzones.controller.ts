import { BadRequestException, Controller, Get, Param, Post, Query, Body } from '@nestjs/common';
import { NoFlyZonesService } from './noflyzones.service';
import { NoFlyZoneQueryDto, UpsertNoFlyZoneDto, IngestBodyDto } from './dtos/no-fly-zone.dto';
import type { NoFlyZone } from '@drone/shared';

@Controller('no-fly-zones')
export class NoFlyZonesController {
  constructor(private readonly service: NoFlyZonesService) {}

  @Get()
  async find(@Query() q: NoFlyZoneQueryDto): Promise<NoFlyZone[]> {
    const filters = { type: q.type, level: q.level, city: q.city };
    if (q.near) {
      const [lat, lng] = q.near.split(',').map(Number);
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        throw new BadRequestException('near 参数格式应为 lat,lng');
      }
      const radius = q.radius ?? 5000;
      if (Number.isNaN(radius) || radius <= 0) {
        throw new BadRequestException('radius 必须为正数（米）');
      }
      return this.service.findNear(lat, lng, radius, filters);
    }
    return this.service.list(filters);
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<NoFlyZone> {
    const z = await this.service.getById(id);
    if (!z) throw new BadRequestException('禁飞区不存在');
    return z;
  }

  @Post()
  async create(@Body() dto: UpsertNoFlyZoneDto): Promise<NoFlyZone> {
    return this.service.upsert(dto);
  }

  /** 空域数据接入入口：支持数组 / GeoJSON FeatureCollection / 外部 URL */
  @Post('ingest')
  async ingest(@Body() body: IngestBodyDto): Promise<{ ingested: number }> {
    const zones = await this.service.ingest(body);
    return { ingested: zones.length };
  }
}
