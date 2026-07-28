import {
  IsArray, IsIn, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class LocationDto {
  @IsNumber() lat: number;
  @IsNumber() lng: number;
}

export class CreateTaskDto {
  @IsString() @IsNotEmpty() title: string;
  @IsString() @IsNotEmpty() description: string;
  @IsString() @IsNotEmpty() industry: string;
  @IsString() @IsNotEmpty() city: string;
  @IsString() @IsNotEmpty() region: string;
  @IsString() @IsNotEmpty() country: string;
  /** 与前端/共享层 createTaskSchema 一致：location 对象（便于 PostGIS 直接落库） */
  @ValidateNested() @Type(() => LocationDto) location: LocationDto;
  @IsOptional() @IsString() deadline?: string;
  @Type(() => Number) @IsPositive() budget: number;
  @IsIn(['fixed', 'hourly']) budgetType: 'fixed' | 'hourly';
  @IsArray() @IsString({ each: true }) requiredDeliverables: string[];
  @Type(() => Number) @IsOptional() @IsPositive() radiusMeters?: number;
  @IsString() @IsNotEmpty() posterId: string;
}
