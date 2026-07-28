import { Controller, Get, Post, Param, Query, Body } from '@nestjs/common';
import { PilotsService } from './pilots.service';
import { CreatePilotDto } from './dtos/create-pilot.dto';
import { Type } from 'class-transformer';
import { IsOptional, IsInt, Min } from 'class-validator';

class PilotQueryDto {
  @IsOptional() city?: string;
  @IsOptional() industry?: string;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) page?: number;
}

@Controller('pilots')
export class PilotsController {
  constructor(private readonly service: PilotsService) {}

  @Get()
  findAll(@Query() q: PilotQueryDto) {
    return this.service.findAll(q);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePilotDto) {
    return this.service.create(dto);
  }
}
