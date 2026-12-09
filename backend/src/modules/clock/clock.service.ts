import { Injectable } from '@nestjs/common';
import { ukYmd } from '../../common/uk-time';
import { ClockRepository } from './clock.repository';

/** Clock entries are kept by UK date, so clocking on just after midnight in BST counts for the right day. */
const todayYmd = () => ukYmd();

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
