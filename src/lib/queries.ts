import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];
export type Role = Database["public"]["Enums"]["app_role"];
export type Profile = Tables["profiles"]["Row"];
export type Batch = Tables["batches"]["Row"];
export type BatchStudent = Tables["batch_students"]["Row"];
export type Attendance = Tables["attendance"]["Row"];
export type TrainingSession = Tables["training_sessions"]["Row"];
export type StockItem = Tables["stock_items"]["Row"];
export type StockTxn = Tables["stock_transactions"]["Row"];
export type CodingProblem = Tables["coding_problems"]["Row"];
export type Submission = Tables["code_submissions"]["Row"];
export type Feedback = Tables["feedback"]["Row"];
export type LeaveRequest = Tables["leave_requests"]["Row"];
export type Announcement = Tables["announcements"]["Row"];
export type UserRole = Tables["user_roles"]["Row"];

export interface Me {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  created_at: string | null;
  role: Role | null;
}

/** Unwraps a database response, throwing on error so React Query and mutations surface it. */
export function ok<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function fetchMe(userId: string, email: string): Promise<Me> {
  const [profile, role] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId).maybeSingle(),
  ]);
  const p = ok(profile);
  const r = ok(role);
  return {
    id: userId,
    email: p?.email || email,
    full_name: p?.full_name || email,
    phone: p?.phone ?? null,
    created_at: p?.created_at ?? null,
    role: r?.role ?? null,
  };
}

// Every list below is scoped by the database's access rules to what the signed-in person may see.
export const profilesQ = queryOptions({
  queryKey: ["profiles"],
  queryFn: async () => ok(await supabase.from("profiles").select("*").order("full_name")),
});

export const rolesQ = queryOptions({
  queryKey: ["user_roles"],
  queryFn: async () => ok(await supabase.from("user_roles").select("*")),
});

export const batchesQ = queryOptions({
  queryKey: ["batches"],
  queryFn: async () => ok(await supabase.from("batches").select("*").order("start_date")),
});

export const batchStudentsQ = queryOptions({
  queryKey: ["batch_students"],
  queryFn: async () => ok(await supabase.from("batch_students").select("*")),
});

export const batchSummaryQ = queryOptions({
  queryKey: ["attendance", "batch-summary"],
  queryFn: async () => ok(await supabase.rpc("batch_attendance_summary")),
});

/** Attendance in a date range; pages through results because one request returns at most 1000 rows. */
export function attendanceQ(from?: string, to?: string) {
  return queryOptions({
    queryKey: ["attendance", "range", from ?? "", to ?? ""],
    queryFn: async () => {
      const out: Attendance[] = [];
      for (let page = 0; ; page++) {
        let q = supabase
          .from("attendance")
          .select("*")
          .order("date", { ascending: false })
          .order("id")
          .range(page * 1000, page * 1000 + 999);
        if (from) q = q.gte("date", from);
        if (to) q = q.lte("date", to);
        const rows = ok(await q);
        out.push(...rows);
        if (rows.length < 1000) break;
      }
      return out;
    },
  });
}

export const sessionsQ = queryOptions({
  queryKey: ["training_sessions"],
  queryFn: async () =>
    ok(await supabase.from("training_sessions").select("*").order("session_date").order("start_time")),
});

export const stockItemsQ = queryOptions({
  queryKey: ["stock_items"],
  queryFn: async () => ok(await supabase.from("stock_items").select("*").order("name")),
});

export const stockTxnsQ = queryOptions({
  queryKey: ["stock_transactions"],
  queryFn: async () =>
    ok(
      await supabase
        .from("stock_transactions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
    ),
});

export const problemsQ = queryOptions({
  queryKey: ["coding_problems"],
  queryFn: async () =>
    ok(await supabase.from("coding_problems").select("*").order("created_at", { ascending: false })),
});

export const submissionsQ = queryOptions({
  queryKey: ["code_submissions"],
  queryFn: async () =>
    ok(
      await supabase
        .from("code_submissions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
    ),
});

export const feedbackQ = queryOptions({
  queryKey: ["feedback"],
  queryFn: async () =>
    ok(await supabase.from("feedback").select("*").order("created_at", { ascending: false }).limit(500)),
});

export const leavesQ = queryOptions({
  queryKey: ["leave_requests"],
  queryFn: async () =>
    ok(
      await supabase
        .from("leave_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
    ),
});

export const announcementsQ = queryOptions({
  queryKey: ["announcements"],
  queryFn: async () =>
    ok(await supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(100)),
});

export function nameMap(profiles: Profile[]): Map<string, Profile> {
  return new Map(profiles.map((p) => [p.id, p]));
}
