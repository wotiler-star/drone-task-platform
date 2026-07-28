import { Module } from '@nestjs/common';
import { PilotsService } from './pilots.service';
import { PilotsController } from './pilots.controller';
import { PilotsRepository } from './pilots.repository';

@Module({
  controllers: [PilotsController],
  providers: [PilotsService, PilotsRepository],
  exports: [PilotsService],
})
export class PilotsModule {}
