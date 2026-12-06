import { Injectable } from '@nestjs/common';
import { JobStatus } from '@prisma/client';
import { DashboardRepository } from './dashboard.repository';

const OPEN_STATUSES: JobStatus[] = ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'];

@Injectable()
export class DashboardService {
  constructor(private readonly repo: DashboardRepository) {}

  async summary() {
    const now = new Date();
    const [jobs, recentActivities] = await Promise.all([
      this.repo.findAllNonQuoteJobs(),
      this.repo.findRecentActivities(10),
    ]);

    const openJobs = jobs.filter((j) => OPEN_STATUSES.includes(j.status));
    const overdueJobs = openJobs.filter((j) => j.targetAt && j.targetAt < now);
    const awaitingPoCount = openJobs.filter((j) => j.awaitingPo).length;
    const ramsNeededCount = openJobs.filter((j) => j.ramsRequired && !j.ramsSent).length;
    const unassignedCount = openJobs.filter((j) => j.assignments.length === 0).length;
    const totalOpenValue = openJobs.reduce((acc, j) => acc + (j.value || 0), 0);

    const byStatus = Object.values(JobStatus).reduce<Record<string, number>>((acc, st) => {
      acc[st] = jobs.filter((j) => j.status === st).length;
      return acc;
    }, {});

    const urgentJobs = openJobs
      .filter((j) => (j.targetAt && j.targetAt < now) || j.priority <= 2)
      .slice(0, 8);

    return {
      kpis: {
        openCount: openJobs.length,
        overdueCount: overdueJobs.length,
        awaitingPoCount,
        ramsNeededCount,
        unassignedCount,
        totalOpenValue,
      },
      byStatus,
      urgentJobs,
      recentActivities,
    };
  }
}
