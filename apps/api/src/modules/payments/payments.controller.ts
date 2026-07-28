import { Controller, Post, Param } from '@nestjs/common';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  @Post(':taskId/fund') fund(@Param('taskId') id: string) {
    return this.service.fund(id);
  }
  @Post(':taskId/release') release(@Param('taskId') id: string) {
    return this.service.release(id);
  }
  @Post(':taskId/refund') refund(@Param('taskId') id: string) {
    return this.service.refund(id);
  }
  @Post(':taskId/dispute') dispute(@Param('taskId') id: string) {
    return this.service.dispute(id);
  }
}
