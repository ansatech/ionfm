import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUserByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: { engineer: { select: { id: true, code: true, name: true } } },
    });
  }

  findUserById(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
      include: { engineer: { select: { id: true, code: true, name: true } } },
    });
  }

  createUser(data: {
    email: string;
    name: string;
    passwordHash: string;
    role: UserRole;
    initials: string;
    avatarColor: string;
  }) {
    return this.prisma.user.create({ data });
  }

  createSession(data: {
    userId: number;
    ipAddress: string | null;
    userAgent: string | null;
    expiresAt: Date;
  }) {
    return this.prisma.userSession.create({ data });
  }

  findSessionWithUser(sessionId: string) {
    return this.prisma.userSession.findUnique({
      where: { id: sessionId },
      include: { user: true },
    });
  }

  touchSessionLastSeen(sessionId: string) {
    return this.prisma.userSession.update({
      where: { id: sessionId },
      data: { lastSeenAt: new Date() },
    });
  }

  revokeSession(sessionId: string) {
    return this.prisma.userSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  revokeAllUserSessions(userId: number) {
    return this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  listUserSessions(userId: number) {
    return this.prisma.userSession.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });
  }
}
