/** Sidebar widget displaying today's visit, engineer, and service summary counts. */
export function TodaySummaryCard() {
  const todayLabel = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="today">
      <small>Today, {todayLabel}</small>
      <div>
        <span>Visits booked</span>
        <b className="num" id="tdVisits">
          0
        </b>
      </div>
      <div>
        <span>Engineers out</span>
        <b className="num">0 of 0</b>
      </div>
      <div>
        <span>Due for service this week</span>
        <b className="num">0</b>
      </div>
    </div>
  );
}
