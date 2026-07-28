import { Injectable } from '@nestjs/common';
import { StoreService } from '../../common/store.service';
import type { Review } from '@drone/shared';
import { CreateReviewDto } from './dtos/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly store: StoreService) {}

  create(dto: CreateReviewDto): Review {
    const review: Review = {
      id: this.store.nextId('r'),
      taskId: dto.taskId,
      pilotId: dto.pilotId,
      authorName: dto.authorName,
      rating: dto.rating,
      comment: dto.comment,
      createdAt: new Date().toISOString(),
      dimensions: dto.quality != null || dto.punctuality != null || dto.communication != null
        ? { quality: dto.quality ?? 5, punctuality: dto.punctuality ?? 5, communication: dto.communication ?? 5 }
        : undefined,
    };
    this.store.reviews.push(review);
    const pilot = this.store.pilots.find((p) => p.id === dto.pilotId);
    if (pilot) {
      pilot.reviewCount += 1;
      pilot.rating = +((pilot.rating * (pilot.reviewCount - 1) + dto.rating) / pilot.reviewCount).toFixed(2);
    }
    return review;
  }

  findByPilot(pilotId: string): Review[] {
    return this.store.reviews.filter((r) => r.pilotId === pilotId);
  }
}
