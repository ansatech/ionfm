import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreatePingDto } from './dto/create-ping.dto';
import { TrackerService } from './tracker.service';

@UseGuards(JwtAuthGuard)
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

  @Post('pings')
  recordPing(@CurrentUser() user: AuthUser, @Body() dto: CreatePingDto) {
    return this.tracker.recordPing(user.id, dto);
  }
}
