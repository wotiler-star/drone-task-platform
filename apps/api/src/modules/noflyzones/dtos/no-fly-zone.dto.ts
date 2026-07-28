import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, IsUrl, Min, ValidateNested } from 'class-validator';

/** 禁飞区查询参数（GET /no-fly-zones） */
export class NoFlyZoneQueryDto {
  /** 中心 "lat,lng"，配合 radius 做空间查询（ST_DWithin） */
  @IsOptional() @IsString() near?: string;
  /** 半径（米） */
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) radius?: number;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsIn(['airport', 'city_center', 'military', 'nature_reserve']) type?: string;
  @IsOptional() @IsIn(['restricted', 'caution']) level?: string;
}

/** 单个禁飞区 upsert（圆或多边形皆可；多边形写入 PostGIS） */
export class UpsertNoFlyZoneDto {
  @IsOptional() @IsString() id?: string;
  @IsString() name!: string;
  @IsIn(['airport', 'city_center', 'military', 'nature_reserve']) type!: string;
  @IsIn(['restricted', 'caution']) level!: string;
  @IsString() city!: string;
  @IsOptional() @IsString() source?: string;
  @IsOptional() @IsString() note?: string;
  /** 圆半径（米），与 geometry 二选一或并存（圆用于降级计算） */
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) radiusMeters?: number;
  /** 多边形（GeoJSON Polygon coordinates: number[][][]） */
  @IsArray() geometry!: number[][][];
  @IsOptional() @IsString() effectiveFrom?: string;
  @IsOptional() @IsString() effectiveTo?: string;
}

/** GeoJSON FeatureCollection 接入载荷 */
export class IngestBodyDto {
  /** 直接传入待写入的禁飞区数组（已含 geometry） */
  @IsOptional() @IsArray() @ValidateNested({ each: true }) zones?: UpsertNoFlyZoneDto[];
  /** 或传入标准 GeoJSON FeatureCollection（properties 携带元数据，geometry 为 Polygon） */
  @IsOptional() features?: unknown;
  /** 或给定外部 GeoJSON URL，由服务端拉取后写入（生产接入无人机云/公安数据源） */
  @IsOptional() @IsUrl({}, { message: 'url 必须为合法 http(s) 链接' }) url?: string;
}
