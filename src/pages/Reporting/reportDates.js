// Keep the recorded local receipt day, without timezone conversion.
export function getReceivedDates(families = []) {
  const dates = new Set();
  for (const family of families) {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/.exec(
      family?.receivedDate || ""
    );
    if (!match) continue;
    const [, year, month, day] = match;
    const date = new Date(`${year}-${month}-${day}T00:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== `${year}-${month}-${day}`) continue;
    dates.add(`${year}${month}${day}`);
  }
  return [...dates].sort();
}
