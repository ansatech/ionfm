import { Injectable } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({
      include: {
        engineer: { select: { id: true, code: true, name: true, isSubcontractor: true } },
        _count: {
          select: {
            sessions: { where: { revokedAt: null } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        engineer: { select: { id: true, code: true, name: true, isSubcontractor: true } },
        _count: {
          select: {
            sessions: { where: { revokedAt: null } },
          },
        },
      },
    });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  create(data: {
    email: string;
    name: string;
    passwordHash: string;
    role: UserRole;
    initials: string;
    avatarColor: string;
  }) {
    return this.prisma.user.create({ data });
  }

  update(id: number, data: Prisma.UserUpdateInput) {
    return this.prisma.user.update({ where: { id }, data });
  }

  async linkEngineer(userId: number, engineerId: number | null) {
    await this.prisma.engineer.updateMany({
      where: { userId },
      data: { userId: null },
    });
    if (engineerId !== null) {
      await this.prisma.engineer.update({
        where: { id: engineerId },
        data: { userId },
      });
    }
  }
}
