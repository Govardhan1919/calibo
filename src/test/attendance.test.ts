import { describe, expect, it } from "vitest";
import { attendancePercent, summarize } from "@/lib/attendance";

describe("attendance percentage", () => {
  it("is present days out of marked days", () => {
    expect(attendancePercent(3, 4)).toBe(75);
  });

  it("is unknown when no attendance is marked", () => {
    expect(attendancePercent(0, 0)).toBeNull();
  });

  it("counts Present, Absent and Leave, and Leave does not count as present", () => {
    const s = summarize([
      { status: "present" },
      { status: "present" },
      { status: "absent" },
      { status: "leave" },
    ]);
    expect(s).toEqual({ present: 2, absent: 1, leave: 1, total: 4, percent: 50 });
  });
});
