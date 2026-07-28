import { Controller, Get, Post, Param, Query, Body } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dtos/create-task.dto';
import { Type } from 'class-transformer';
import { IsOptional, IsInt, Min, IsIn } from 'class-validator';

class TaskQueryDto {
  @IsOptional() city?: string;
  @IsOptional() industry?: string;
  @IsOptional() @IsIn(['open', 'matched', 'in_progress', 'delivered', 'completed', 'cancelled']) status?: string;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) page?: number;
}

@Controller('tasks')
export class TasksController {
  constructor(private readonly service: TasksService) {}

  @Get()
  findAll(@Query() q: TaskQueryDto) {
    return this.service.findAll(q);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateTaskDto) {
    return this.service.create(dto);
  }
}
