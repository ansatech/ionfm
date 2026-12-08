import { Body, Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

function extractMeta(req: { headers: Record<string, string | string[] | undefined>; ip?: string }) {
  const fwd = req.headers['x-forwarded-for'];
  const ipAddress = Array.isArray(fwd)
    ? fwd[0]
    : typeof fwd === 'string'
      ? fwd.split(',')[0].trim()
      : req.ip;
  const ua = req.headers['user-agent'];
  const userAgent = Array.isArray(ua) ? ua[0] : ua;
  return { ipAddress, userAgent };
}

function setSessionCookie(
  res: Response,
  req: { secure?: boolean; headers: Record<string, string | string[] | undefined> },
  token: string,
) {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('ionfm_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(isSecure),
    path: '/api',
    maxAge: 7 * 24 * 3600 * 1000,
  });
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto, @Req() req: any, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.register(dto, extractMeta(req));
    setSessionCookie(res, req, result.access_token);
    return result;
  }

  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: any, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(dto.email, dto.password, extractMeta(req));
    setSessionCookie(res, req, result.access_token);
    return result;
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response) {
    res.clearCookie('ionfm_session', { path: '/api' });
    return this.auth.logout(user.sid);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout-all')
  async logoutAll(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response) {
    res.clearCookie('ionfm_session', { path: '/api' });
    return this.auth.logoutAll(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  sessions(@CurrentUser() user: AuthUser) {
    return this.auth.listSessions(user.id, user.sid);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}
