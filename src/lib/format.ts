import { endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from "date-fns";

/** Local calendar date as yyyy-MM-dd (dates are stored without a time zone). */
export function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function niceDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return format(parseISO(iso), "d MMM yyyy");
}

export function niceDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return format(parseISO(iso), "d MMM yyyy, HH:mm");
}

export type Period = "daily" | "weekly" | "monthly";

export function periodRange(period: Period, anchorISO: string): { from: string; to: string } {
  const d = parseISO(anchorISO);
  if (period === "daily") return { from: anchorISO, to: anchorISO };
  if (period === "weekly") {
    return {
      from: toISODate(startOfWeek(d, { weekStartsOn: 1 })),
      to: toISODate(endOfWeek(d, { weekStartsOn: 1 })),
    };
  }
  return { from: toISODate(startOfMonth(d)), to: toISODate(endOfMonth(d)) };
}

export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/duplicate key|already exists/i.test(msg)) return "That already exists.";
  if (/row-level security|permission denied/i.test(msg))
    return "You don't have permission to do that.";
  if (/violates check constraint/i.test(msg)) return "Some of the values entered are not valid.";
  if (/Failed to fetch|NetworkError/i.test(msg))
    return "Could not reach the server. Check your connection and try again.";
  return msg || "Something went wrong. Please try again.";
}
