import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ClockRepository {
  constructor(private readonly prisma: PrismaService) {}

  findForDate(userId: number, date: string) {
    return this.prisma.clockEntry.findUnique({
      where: { userId_date: { userId, date } },
    });
  }

  upsertClockOn(userId: number, date: string) {
    return this.prisma.clockEntry.upsert({
      where: { userId_date: { userId, date } },
      update: { clockedOnAt: new Date(), clockedOffAt: null },
      create: { userId, date },
    });
  }

  markClockOff(userId: number, date: string) {
    return this.prisma.clockEntry.updateMany({
      where: { userId, date },
      data: { clockedOffAt: new Date() },
    });
  }
}
