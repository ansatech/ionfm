import { Module } from '@nestjs/common';
import { OutboxModule } from '../outbox/outbox.module';
import { JobReportsController } from './job-reports.controller';
import { JobReportsService } from './job-reports.service';

@Module({
  imports: [OutboxModule],
  controllers: [JobReportsController],
  providers: [JobReportsService],
})
export class JobReportsModule {}
