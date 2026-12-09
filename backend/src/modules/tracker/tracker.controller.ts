import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreatePingDto } from './dto/create-ping.dto';
import { TrackerService } from './tracker.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DIRECTOR, UserRole.OFFICE)
@Controller('tracker')
export class TrackerController {
  constructor(private readonly tracker: TrackerService) {}

  @Get('pings')
  listPings() {
    return this.tracker.listPings();
  }

  /** Staff and their last position, for the tracker and the dashboard. */
  @Get('latest')
  latest() {
    return this.tracker.latest();
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE, UserRole.ENGINEER, UserRole.SUBCONTRACTOR)
  @Post('pings')
  recordPing(@CurrentUser() user: AuthUser, @Body() dto: CreatePingDto) {
    return this.tracker.recordPing(user.id, dto);
  }
}
