import { Module } from '@nestjs/common';
import { StoreModule } from './common/store.module';
import { DatabaseModule } from './common/database.module';
import { PilotsModule } from './modules/pilots/pilots.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { MatchingModule } from './modules/matching/matching.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { SearchModule } from './modules/search/search.module';
import { NoFlyZonesModule } from './modules/noflyzones/noflyzones.module';
import { OrdersModule } from './modules/orders/orders.module';

@Module({
  imports: [StoreModule, DatabaseModule, PilotsModule, TasksModule, MatchingModule, PaymentsModule, ReviewsModule, SearchModule, NoFlyZonesModule, OrdersModule],
})
export class AppModule {}
