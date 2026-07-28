import { Module } from '@nestjs/common';
import { MatchingService } from './matching.service';
import { MatchingController } from './matching.controller';
import { PilotsModule } from '../pilots/pilots.module';

@Module({
  imports: [PilotsModule],
  controllers: [MatchingController],
  providers: [MatchingService],
})
export class MatchingModule {}
