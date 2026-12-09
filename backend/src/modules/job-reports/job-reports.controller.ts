import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { SaveReportDto } from './job-reports.dto';
import { JobReportsService } from './job-reports.service';

/** Engineer visit reports for the office to check and send to the client (the Job reports page). */
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DIRECTOR, UserRole.OFFICE)
@Controller('job-reports')
export class JobReportsController {
  constructor(private readonly reports: JobReportsService) {}

  /** Reports to review: finished visits grouped by job and day. */
  @Get()
  queue() {
    return this.reports.queue();
  }

  @Post()
  save(@Body() dto: SaveReportDto, @CurrentUser() user: AuthUser) {
    return this.reports.save(dto, user);
  }
}
