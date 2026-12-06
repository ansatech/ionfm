import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser } from '../../common/types/auth-user.type';
import { AuthRepository } from './auth.repository';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly repo: AuthRepository) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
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
