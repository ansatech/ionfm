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

  /** The newest ping from each user. */
  findLastPerUser() {
    return this.prisma.locationPing.findMany({
      distinct: ['userId'],
      orderBy: [{ userId: 'asc' }, { createdAt: 'desc' }],
    });
  }

  findStaff() {
    return this.prisma.engineer.findMany({
      where: { isSubcontractor: false, isActive: true },
      select: { id: true, code: true, name: true, avatarColor: true, vanReg: true, vehicleModel: true, userId: true },
      orderBy: { name: 'asc' },
    });
  }

  findJobs(ids: number[]) {
    return this.prisma.job.findMany({
      where: { id: { in: ids } },
      select: { id: true, jobNumber: true, name: true, site: { select: { name: true, postcode: true } } },
    });
  }

  findEngineerOfUser(userId: number) {
    return this.prisma.engineer.findUnique({ where: { userId }, select: { id: true } });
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
