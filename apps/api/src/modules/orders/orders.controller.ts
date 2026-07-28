import { Controller, Post, Param, Body, Get, Query } from '@nestjs/common';
import { OrdersService } from './orders.service';
import {
  AcceptOrderDto,
  SubmitOrderDto,
  DisputeOrderDto,
  OrderQueryDto,
  AcceptDeliverableDto,
  AnnotationDto,
  ResubmitDto,
} from './dtos/order.dto';

@Controller('orders')
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Get()
  listMy(@Query() q: OrderQueryDto) {
    return this.service.listMy(q);
  }

  @Post(':taskId/accept')
  accept(@Param('taskId') taskId: string, @Body() dto: AcceptOrderDto) {
    return this.service.accept(taskId, dto.pilotId);
  }

  @Post(':taskId/start')
  start(@Param('taskId') taskId: string) {
    return this.service.start(taskId);
  }

  @Post(':taskId/submit')
  submit(@Param('taskId') taskId: string, @Body() dto: SubmitOrderDto) {
    return this.service.submit(taskId, dto.deliverables);
  }

  @Post(':taskId/complete')
  complete(@Param('taskId') taskId: string) {
    return this.service.complete(taskId);
  }

  @Post(':taskId/dispute')
  dispute(@Param('taskId') taskId: string, @Body() dto: DisputeOrderDto) {
    return this.service.dispute(taskId, dto.reason);
  }

  @Post(':taskId/cancel')
  cancel(@Param('taskId') taskId: string) {
    return this.service.cancel(taskId);
  }

  @Post(':taskId/deliverables/:deliverableId')
  acceptDeliverable(
    @Param('taskId') taskId: string,
    @Param('deliverableId') deliverableId: string,
    @Body() dto: AcceptDeliverableDto,
  ) {
    return this.service.acceptDeliverable(taskId, deliverableId, dto.status);
  }

  @Post(':taskId/deliverables/:deliverableId/annotations')
  addAnnotation(
    @Param('taskId') taskId: string,
    @Param('deliverableId') deliverableId: string,
    @Body() dto: AnnotationDto,
  ) {
    return this.service.addAnnotation(taskId, deliverableId, {
      text: dto.text,
      x: dto.x,
      y: dto.y,
      author: dto.author,
    });
  }

  @Post(':taskId/deliverables/:deliverableId/resubmit')
  resubmit(
    @Param('taskId') taskId: string,
    @Param('deliverableId') deliverableId: string,
    @Body() dto: ResubmitDto,
  ) {
    return this.service.resubmitDeliverable(taskId, deliverableId, {
      url: dto.url,
      note: dto.note,
      author: dto.author,
    });
  }
}
