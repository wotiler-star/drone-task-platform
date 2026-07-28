import { Controller, Get, Param } from '@nestjs/common';
import { MatchingService } from './matching.service';

@Controller('matching')
export class MatchingController {
  constructor(private readonly service: MatchingService) {}

  @Get(':taskId')
  match(@Param('taskId') taskId: string) {
    return this.service.match(taskId);
  }
}
