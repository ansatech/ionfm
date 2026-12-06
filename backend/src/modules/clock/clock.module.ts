import { Module } from '@nestjs/common';
import { ClockController } from './clock.controller';
import { ClockRepository } from './clock.repository';
import { ClockService } from './clock.service';

@Module({
  controllers: [ClockController],
  providers: [ClockRepository, ClockService],
})
export class ClockModule {}
