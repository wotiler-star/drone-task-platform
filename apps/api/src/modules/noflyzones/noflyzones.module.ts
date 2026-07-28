import { Module } from '@nestjs/common';
import { NoFlyZonesController } from './noflyzones.controller';
import { NoFlyZonesService } from './noflyzones.service';
import { NoFlyZonesRepository } from './noflyzones.repository';

@Module({
  controllers: [NoFlyZonesController],
  providers: [NoFlyZonesService, NoFlyZonesRepository],
  exports: [NoFlyZonesService],
})
export class NoFlyZonesModule {}
