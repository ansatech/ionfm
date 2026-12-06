import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { plainToInstance } from 'class-transformer';
import { AuthRepository } from './auth.repository';
import { AuthResponseDto, UserResponseDto } from './dto/auth-response.dto';
import { RegisterDto } from './dto/register.dto';

const AVATAR_COLORS = ['#4E7A1C', '#4F7CA3', '#7A62C2', '#B5672A', '#2F8F6B', '#3B6FB6'];
const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;

export interface SessionMeta {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly jwt: JwtService,
  ) {}

  private async createSessionAndToken(
    user: User & { engineer?: { id: number } | null },
    meta: SessionMeta,
  ): Promise<AuthResponseDto> {
    const session = await this.repo.createSession({
      userId: user.id,
      ipAddress: meta.ipAddress || null,
      userAgent: meta.userAgent ? meta.userAgent.slice(0, 500) : null,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    });

    const payload = {
      sub: user.id,
      sid: session.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    return plainToInstance(
      AuthResponseDto,
      {
        access_token: await this.jwt.signAsync(payload),
        sessionId: session.id,
        user: { ...user, engineerId: user.engineer?.id ?? null },
      },
      { excludeExtraneousValues: true },
    );
  }

  async register(dto: RegisterDto, meta: SessionMeta = {}) {
    const email = dto.email.trim().toLowerCase();
    const name = dto.name.trim();

    const existing = await this.repo.findUserByEmail(email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const allowedRoles: UserRole[] = [UserRole.OFFICE, UserRole.ENGINEER, UserRole.SUBCONTRACTOR];
    const role = dto.role && allowedRoles.includes(dto.role) ? dto.role : UserRole.OFFICE;

    const parts = name.split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : name.slice(0, 2).toUpperCase();
    const avatarColor = AVATAR_COLORS[name.length % AVATAR_COLORS.length];
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.repo.createUser({
      email,
      name,
      passwordHash,
      role,
      initials,
      avatarColor,
    });

    return this.createSessionAndToken(user, meta);
  }

  async login(email: string, password: string, meta: SessionMeta = {}) {
    const user = await this.repo.findUserByEmail(email.trim().toLowerCase());
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.createSessionAndToken(user, meta);
  }

  async logout(sessionId: string) {
    await this.repo.revokeSession(sessionId);
    return { ok: true };
  }

  async logoutAll(userId: number) {
    await this.repo.revokeAllUserSessions(userId);
    return { ok: true };
  }

  async listSessions(userId: number, currentSid: string) {
    const rows = await this.repo.listUserSessions(userId);
    return rows.map((s) => ({
      id: s.id,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      expiresAt: s.expiresAt,
      revokedAt: s.revokedAt,
      isCurrent: s.id === currentSid,
    }));
  }

  async me(userId: number): Promise<UserResponseDto> {
    const user = await this.repo.findUserById(userId);
    if (!user) throw new NotFoundException('User not found');
    return plainToInstance(
      UserResponseDto,
      { ...user, engineerId: user.engineer?.id ?? null },
      { excludeExtraneousValues: true },
    );
  }
}
