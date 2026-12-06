import { Injectable } from '@nestjs/common';
import { ClockRepository } from './clock.repository';

function todayYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

@Injectable()
export class ClockService {
  constructor(private readonly repo: ClockRepository) {}

  today(userId: number) {
    return this.repo.findForDate(userId, todayYmd());
  }

  clockOn(userId: number) {
    return this.repo.upsertClockOn(userId, todayYmd());
  }

  async clockOff(userId: number) {
    const date = todayYmd();
    await this.repo.markClockOff(userId, date);
    return this.repo.findForDate(userId, date);
  }
}
