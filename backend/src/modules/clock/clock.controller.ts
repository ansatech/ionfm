import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { ClockService } from './clock.service';

@UseGuards(JwtAuthGuard)
@Controller('clock')
export class ClockController {
  constructor(private readonly clock: ClockService) {}

  @Get('today')
  today(@CurrentUser() user: AuthUser) {
    return this.clock.today(user.id);
  }

  @Post('on')
  clockOn(@CurrentUser() user: AuthUser) {
    return this.clock.clockOn(user.id);
  }

  @Post('off')
  clockOff(@CurrentUser() user: AuthUser) {
    return this.clock.clockOff(user.id);
  }
}
