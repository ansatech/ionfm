import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query, Res, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { SendEmailDto } from './dto/send-email.dto';
import { GmailService } from './gmail.service';

@Controller('gmail')
export class GmailController {
  constructor(private readonly gmail: GmailService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Get('status')
  status(@CurrentUser() user: AuthUser) {
    return this.gmail.getStatus(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Get('connect-url')
  connectUrl(@CurrentUser() user: AuthUser) {
    return this.gmail.getConnectUrl(user.id);
  }

  @Get('callback')
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Res() res: any,
  ) {
    const redirectPath = await this.gmail.handleCallback(code, state, error);
    return res.redirect(redirectPath);
  }

  @Post('webhook')
  webhook(@Body() body: any, @Query('token') token?: string) {
    return this.gmail.handleWebhook(body, token);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('sync')
  syncAll(@CurrentUser() user: AuthUser) {
    return this.gmail.syncAll(user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('accounts/:id/sync')
  syncAccount(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.gmail.syncAccount(user.id, id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Delete('accounts/:id')
  disconnectAccount(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.gmail.disconnectAccount(user.id, id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Get('messages')
  messages(@CurrentUser() user: AuthUser, @Query('accountId') accountId?: string) {
    return this.gmail.listMessages(user.id, accountId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('send')
  send(@CurrentUser() user: AuthUser, @Body() dto: SendEmailDto) {
    return this.gmail.sendEmail(user.id, dto);
  }
}
