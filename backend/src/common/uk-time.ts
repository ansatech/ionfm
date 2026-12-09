/** Dates and times as they are in the UK (GMT or BST), whatever the server's own time zone. */
const parts = (d: Date) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );

/** "2026-12-09" in the UK. */
export const ukYmd = (d: Date = new Date()) => {
  const p = parts(d);
  return `${p.year}-${p.month}-${p.day}`;
};

/** "14:05" in the UK. */
export const ukHM = (d: Date = new Date()) => {
  const p = parts(d);
  return `${p.hour}:${p.minute}`;
};
