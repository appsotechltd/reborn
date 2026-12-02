// Dates in a user's time zone.

/** The YYYY-MM-DD date at `now` in time zone tz (UTC if tz is unknown). */
export function localDate(tz: string, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** The hour (0-23) at `now` in time zone tz. */
export function localHour(tz: string, now: Date = new Date()): number {
  try {
    const h = new Intl.DateTimeFormat("en-GB", { timeZone: tz || "UTC", hour: "2-digit", hourCycle: "h23" }).format(now);
    return parseInt(h, 10);
  } catch {
    return now.getUTCHours();
  }
}

/** Adds days to a YYYY-MM-DD date. */
export function addDays(day: string, n: number): string {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const todayUTC = (now: Date = new Date()) => now.toISOString().slice(0, 10);

export const addDaysISO = (iso: string | Date, n: number) => {
  const d = new Date(iso);
  d.setTime(d.getTime() + n * 86400_000);
  return d.toISOString();
};
