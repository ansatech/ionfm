import { Injectable } from '@nestjs/common';
import { CreatePingDto } from './dto/create-ping.dto';
import { TrackerRepository } from './tracker.repository';

@Injectable()
export class TrackerService {
  constructor(private readonly repo: TrackerRepository) {}

  listPings() {
    return this.repo.findLatestPings();
  }

  recordPing(userId: number, dto: CreatePingDto) {
    return this.repo.createPing({
      userId,
      engineerId: dto.engineerId ?? null,
      jobId: dto.jobId ?? null,
      event: dto.event || 'checkin',
      lat: dto.lat,
      lng: dto.lng,
      accuracy: dto.accuracy ?? null,
    });
  }
}
