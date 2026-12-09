import { Injectable } from '@nestjs/common';
import { CreatePingDto } from './dto/create-ping.dto';
import { TrackerRepository } from './tracker.repository';

@Injectable()
export class TrackerService {
  constructor(private readonly repo: TrackerRepository) {}

  listPings() {
    return this.repo.findLatestPings();
  }

  /** Every active member of staff with their last location from the engineer app, if any. */
  async latest() {
    const [staff, pings] = await Promise.all([this.repo.findStaff(), this.repo.findLastPerUser()]);
    const byEng = new Map<number, (typeof pings)[number]>();
    const engOfUser = new Map(staff.filter((e) => e.userId).map((e) => [e.userId!, e.id]));
    for (const p of pings) {
      const eid = p.engineerId ?? engOfUser.get(p.userId);
      if (!eid) continue;
      const had = byEng.get(eid);
      if (!had || had.createdAt < p.createdAt) byEng.set(eid, p);
    }
    const jobIds = [...new Set([...byEng.values()].map((p) => p.jobId).filter((x): x is number => !!x))];
    const jobs = new Map((jobIds.length ? await this.repo.findJobs(jobIds) : []).map((j) => [j.id, j]));
    return staff.map(({ userId: _u, ...e }) => {
      const p = byEng.get(e.id);
      return {
        ...e,
        ping: p
          ? {
              event: p.event,
              lat: p.lat,
              lng: p.lng,
              accuracy: p.accuracy,
              at: p.createdAt,
              job: p.jobId ? (jobs.get(p.jobId) ?? null) : null,
            }
          : null,
      };
    });
  }

  async recordPing(userId: number, dto: CreatePingDto) {
    const engineerId = dto.engineerId ?? (await this.repo.findEngineerOfUser(userId))?.id ?? null;
    return this.repo.createPing({
      userId,
      engineerId,
      jobId: dto.jobId ?? null,
      event: dto.event || 'checkin',
      lat: dto.lat,
      lng: dto.lng,
      accuracy: dto.accuracy ?? null,
    });
  }
}
