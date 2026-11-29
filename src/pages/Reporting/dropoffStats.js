// Receipt timestamps are already recorded in local time. Do not convert zones.
export function receiptTime(family) {
  if (family?.receiveStatus === 'direct-hamper' || family?.status === 'deleted') return null;
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::\d{2})?/.exec(family?.receivedDate || '');
  if (!match) return null;
  const [, date, hour, minute] = match;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || Number(hour) > 23 || Number(minute) > 59) return null;
  return { date, minute: Number(hour) * 60 + Number(minute) };
}
export function timeLabel(minute) {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}
export function timeBounds(families) {
  const times = families.map(receiptTime).filter(Boolean).map(receipt => receipt.minute);
  return {
    start: Math.min(8 * 60, ...times.map(minute => Math.floor(minute / 60) * 60)),
    end: Math.max(19 * 60, ...times.map(minute => Math.floor(minute / 60) * 60 + 60)),
  };
}
export function periodCounts(families, date, minutes, bounds) {
  const periods = [];
  for (let start = bounds.start; start < bounds.end; start += minutes) {
    const end = Math.min(start + minutes, bounds.end);
    periods.push({ start, end, label: `${timeLabel(start)} – ${timeLabel(end)}`, count: 0, perMinute: 0 });
  }
  for (const family of families) {
    const receipt = receiptTime(family);
    if (!receipt || receipt.date !== date || receipt.minute < bounds.start || receipt.minute >= bounds.end) continue;
    periods[Math.floor((receipt.minute - bounds.start) / minutes)].count++;
  }
  return periods.map(period => ({ ...period, perMinute: period.count / (period.end - period.start) }));
}
