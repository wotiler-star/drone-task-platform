import { Module } from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { PilotsModule } from '../pilots/pilots.module';

@Module({
  imports: [PilotsModule],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
