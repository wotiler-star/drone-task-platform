import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { SearchService } from './search.service';
import type { NearbyPilot } from '@drone/shared';

@Controller('search')
export class SearchController {
  constructor(private readonly service: SearchService) {}

  @Get()
  async search(
    @Query('q') q = '',
    @Query('near') near?: string,
    @Query('radius') radius?: string,
    @Query('industry') industry?: string,
    @Query('limit') limit?: string,
  ): Promise<NearbyPilot[] | { pilots: unknown[]; tasks: unknown[] }> {
    // 空间查询优先：/search?near=lat,lng&radius=5000&industry=inspection&limit=8
    if (near) {
      const [lat, lng] = near.split(',').map(Number);
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        throw new BadRequestException('near 参数格式应为 lat,lng');
      }
      const radiusMeters = radius ? Number(radius) : 5000;
      if (Number.isNaN(radiusMeters) || radiusMeters <= 0) {
        throw new BadRequestException('radius 必须为正数（米）');
      }
      return this.service.nearby(
        { lat, lng },
        radiusMeters,
        { industry: industry as NearbyPilot['industries'][number] | undefined, limit: limit ? Number(limit) : undefined },
      );
    }
    return this.service.search(q);
  }
}
