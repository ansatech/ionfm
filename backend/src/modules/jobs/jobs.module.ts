import { Module } from '@nestjs/common';
import { JobsController } from './jobs.controller';
import { JobsRepository } from './jobs.repository';
import { JobsService } from './jobs.service';
import { WorksOrderService } from './works-order/works-order.service';

@Module({
  controllers: [JobsController],
  providers: [JobsRepository, JobsService, WorksOrderService],
})
export class JobsModule {}
