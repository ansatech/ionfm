import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TrackerRepository {
  constructor(private readonly prisma: PrismaService) {}

  findLatestPings() {
    return this.prisma.locationPing.findMany({
      include: {
        user: { select: { id: true, name: true, email: true, initials: true, avatarColor: true } },
        engineer: { select: { id: true, code: true, name: true, vanReg: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  createPing(data: {
    userId: number;
    engineerId: number | null;
    jobId: number | null;
    event: string;
    lat: number;
    lng: number;
    accuracy: number | null;
  }) {
    return this.prisma.locationPing.create({ data });
  }
}
