import { useMemo, useState } from 'react';
import { useWorkspace } from '../../store/workspaceStore';

function toLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Sidebar widget displaying today's visit, engineer, and service summary counts. */
export function TodaySummaryCard() {
  const { data } = useWorkspace();
  const [todayMeta] = useState(() => {
    const now = new Date();
    return {
      label: now.toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
      ymd: toLocalYmd(now),
      nowMs: now.getTime(),
      weekEndMs: now.getTime() + 7 * 86_400_000,
    };
  });

  const stats = useMemo(() => {
    const nonSubEngs = Object.entries(data?.engineers || {}).filter(([, e]) => !e.sub);
    const nonSubCodes = new Set(nonSubEngs.map(([code]) => code));
    const todaysVisits = (data?.visits || []).filter(({ visit }) => {
      const dt = visit?.date instanceof Date ? visit.date : visit?.date ? new Date(visit.date) : null;
      return dt && !Number.isNaN(dt.getTime()) && toLocalYmd(dt) === todayMeta.ymd;
    });

    const outToday = new Set(
      todaysVisits
        .map(({ visit }) => visit?.eng)
        .filter((code): code is string => Boolean(code && nonSubCodes.has(code))),
    ).size;

    let dueThisWeek = 0;
    Object.values(data?.assets || {}).forEach((list) => {
      (list || []).forEach((a) => {
        const dt = a.next instanceof Date ? a.next : a.next ? new Date(a.next) : null;
        if (!dt) return;
        const ts = dt.getTime();
        if (ts >= todayMeta.nowMs && ts <= todayMeta.weekEndMs) dueThisWeek += 1;
      });
    });

    return {
      visitsToday: todaysVisits.length,
      outToday,
      totalEngs: nonSubEngs.length,
      dueThisWeek,
    };
  }, [data, todayMeta]);

  return (
    <div className="today">
      <small>Today, {todayMeta.label}</small>
      <div>
        <span>Visits booked</span>
        <b className="num" id="tdVisits">
          {stats.visitsToday}
        </b>
      </div>
      <div>
        <span>Engineers out</span>
        <b className="num">
          {stats.outToday} of {stats.totalEngs}
        </b>
      </div>
      <div>
        <span>Due for service this week</span>
        <b className="num">{stats.dueThisWeek}</b>
      </div>
    </div>
  );
}
