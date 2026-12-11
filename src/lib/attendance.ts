export type AttendanceStatus = "present" | "absent" | "leave";

export interface AttendanceSummary {
  present: number;
  absent: number;
  leave: number;
  /** Working days: every day attendance was marked. */
  total: number;
  /** Present days out of working days, as a whole percent; null when nothing is marked. */
  percent: number | null;
}

/** Attendance percentage = present days / marked days. Absent and Leave both count against it. */
export function attendancePercent(present: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((present / total) * 100);
}

export function summarize(rows: ReadonlyArray<{ status: AttendanceStatus }>): AttendanceSummary {
  let present = 0;
  let absent = 0;
  let leave = 0;
  for (const r of rows) {
    if (r.status === "present") present++;
    else if (r.status === "absent") absent++;
    else leave++;
  }
  const total = present + absent + leave;
  return { present, absent, leave, total, percent: attendancePercent(present, total) };
}

export function formatPercent(p: number | null): string {
  return p === null ? "—" : `${p}%`;
}
