import { IsArray, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePilotDto {
  @IsString() @IsNotEmpty() name: string;
  @IsString() @IsNotEmpty() city: string;
  @IsString() @IsNotEmpty() region: string;
  @IsString() @IsNotEmpty() country: string;
  @IsNumber() lat: number;
  @IsNumber() lng: number;
  @IsArray() @IsString({ each: true }) industries: string[];
  @IsArray() @IsString({ each: true }) fleet: string[];
  @Type(() => Number) @IsInt() @Min(0) hourlyRate: number;
  @IsString() bio: string;
}
