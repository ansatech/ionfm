import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('summary')
  summary(
    @Query('jobsPeriod') jobsPeriod?: string,
    @Query('accPeriod') accPeriod?: string,
  ) {
    return this.dashboard.summary(jobsPeriod, accPeriod);
  }
}
