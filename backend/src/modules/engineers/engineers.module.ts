import { Module } from '@nestjs/common';
import { EngineersController } from './engineers.controller';
import { EngineersRepository } from './engineers.repository';
import { EngineersService } from './engineers.service';

@Module({
  controllers: [EngineersController],
  providers: [EngineersRepository, EngineersService],
})
export class EngineersModule {}
