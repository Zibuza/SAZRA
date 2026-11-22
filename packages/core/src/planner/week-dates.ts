/**
 * Day-chip indices (0=Mon .. 6=Sun) to ISO dates. All arithmetic is on the YYYY-MM-DD string at UTC
 * noon, so the device timezone never shifts a day. Building a local-midnight Date and calling
 * toISOString() moves every date back one day east of UTC (Georgia is UTC+4): Tue became Mon, Sun became Sat.
 */
const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

/** Next Monday strictly after `now`, from the local calendar date of `now`. */
export function nextMondayIso(now: Date): string {
  const dow = now.getDay(); // 0=Sun .. 6=Sat, local
  const offset = dow === 0 ? 1 : 8 - dow;
  const local = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}`;
}

/** ISO dates for the given day indices in the week starting `mondayIso`. Sorted, unique, out-of-range dropped. */
export function weekDatesFromIndices(mondayIso: string, indices: number[]): string[] {
  const base = Date.parse(`${mondayIso}T12:00:00Z`);
  const valid = [...new Set(indices)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b);
  return valid.map((d) => new Date(base + d * DAY_MS).toISOString().slice(0, 10));
}

/** 0=Mon .. 6=Sun for an ISO date, timezone-independent. */
export function weekdayOf(dateIso: string): number {
  const dow = new Date(`${dateIso}T12:00:00Z`).getUTCDay();
  return dow === 0 ? 6 : dow - 1;
}
