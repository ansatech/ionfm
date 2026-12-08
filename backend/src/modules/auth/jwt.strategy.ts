import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser } from '../../common/types/auth-user.type';
import { AuthRepository } from './auth.repository';

function extractCookieToken(req: { headers?: { cookie?: string } }): string | null {
  const cookieHeader = req?.headers?.cookie;
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === 'ionfm_session') {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly repo: AuthRepository) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        extractCookieToken,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'ionfm-dev-secret',
    });
  }

  async validate(payload: {
    sub: number;
    sid?: string;
    email: string;
    name: string;
    role: string;
  }): Promise<AuthUser> {
    if (!payload.sid) {
      throw new UnauthorizedException('Invalid session');
    }

    const session = await this.repo.findSessionWithUser(payload.sid);
    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt !== null ||
      session.expiresAt < new Date() ||
      !session.user.isActive
    ) {
      throw new UnauthorizedException('Session expired or revoked');
    }

    if (Date.now() - session.lastSeenAt.getTime() > 60_000) {
      this.repo.touchSessionLastSeen(session.id).catch(() => {});
    }

    return {
      id: session.user.id,
      sid: session.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
    };
  }
}
