import { Controller, Get, Post, Query, Body } from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dtos/create-review.dto';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Get() findAll(@Query('pilotId') pilotId?: string) {
    return pilotId ? this.service.findByPilot(pilotId) : [];
  }

  @Post() create(@Body() dto: CreateReviewDto) {
    return this.service.create(dto);
  }
}
