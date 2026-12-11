import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Empty, Field, NativeSelect, PageHeader, StatCard, StatusBadge, TableWrap } from "@/components/academy/bits";
import { useAct } from "@/hooks/use-act";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { formatPercent, summarize, type AttendanceStatus } from "@/lib/attendance";
import { downloadCsv } from "@/lib/csv";
import { niceDate, periodRange, todayISO, type Period } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import { attendanceQ, batchStudentsQ, batchesQ, nameMap, ok, profilesQ } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/attendance")({
  head: () => pageHead("Attendance", "Mark attendance and view daily, weekly and monthly reports."),
  component: AttendancePage,
});

const STATUSES: AttendanceStatus[] = ["present", "absent", "leave"];

function AttendancePage() {
  const me = useMe();
  if (me.role === "student") return <MyAttendance />;
  return (
    <>
      <PageHeader title="Attendance" description="Mark daily attendance and view reports." />
      <Tabs defaultValue="mark">
        <TabsList>
          <TabsTrigger value="mark">Mark attendance</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>
        <TabsContent value="mark" className="mt-4">
          <MarkAttendance />
        </TabsContent>
        <TabsContent value="reports" className="mt-4">
          <Reports />
        </TabsContent>
      </Tabs>
    </>
  );
}

function MarkAttendance() {
  const [batches, members, profiles] = useSuspenseQueries({ queries: [batchesQ, batchStudentsQ, profilesQ] });
  const names = nameMap(profiles.data);
  const [batchId, setBatchId] = useState(batches.data[0]?.id ?? "");
  const [date, setDate] = useState(todayISO());
  const existing = useQuery({ ...attendanceQ(date, date), enabled: Boolean(batchId && date) });
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});

  const students = members.data
    .filter((m) => m.batch_id === batchId)
    .map((m) => ({ id: m.student_id, name: names.get(m.student_id)?.full_name ?? "Student" }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Load what is already saved for the chosen batch and day.
  useEffect(() => {
    const next: Record<string, AttendanceStatus> = {};
    for (const r of existing.data ?? []) if (r.batch_id === batchId) next[r.student_id] = r.status;
    setMarks(next);
  }, [existing.data, batchId]);

  const save = useAct(
    async () => {
      if (date > todayISO()) throw new Error("Attendance cannot be marked for a future date.");
      const rows = students.flatMap((s) => {
        const status = marks[s.id];
        return status ? [{ batch_id: batchId, student_id: s.id, date, status }] : [];
      });
      if (rows.length === 0) throw new Error("Mark at least one student first.");
      ok(await supabase.from("attendance").upsert(rows, { onConflict: "student_id,date" }).select());
    },
    { success: "Attendance saved." },
  );

  if (batches.data.length === 0) return <Empty>No batches are assigned to you yet.</Empty>;
  const markedCount = students.filter((s) => marks[s.id]).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
        <Field label="Batch" htmlFor="m-batch">
          <NativeSelect id="m-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
            {batches.data.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Date" htmlFor="m-date">
          <Input id="m-date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} className="bg-card" />
        </Field>
        <Button
          variant="outline"
          onClick={() => setMarks(Object.fromEntries(students.map((s) => [s.id, "present" as const])))}
          disabled={students.length === 0}
        >
          Mark all present
        </Button>
      </div>

      {students.length === 0 ? (
        <Empty>This batch has no students yet.</Empty>
      ) : (
        <>
          <ul className="divide-y rounded-xl border bg-card shadow-xs">
            {students.map((s) => (
              <li key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0 truncate text-sm font-medium">{s.name}</span>
                <div role="radiogroup" aria-label={`Attendance for ${s.name}`} className="flex shrink-0 gap-1.5">
                  {STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      role="radio"
                      aria-checked={marks[s.id] === st}
                      onClick={() => setMarks({ ...marks, [s.id]: st })}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium capitalize outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                        marks[s.id] !== st && "bg-card text-muted-foreground hover:bg-muted",
                        marks[s.id] === st && st === "present" && "border-success bg-success text-success-foreground",
                        marks[s.id] === st && st === "absent" && "border-destructive bg-destructive text-destructive-foreground",
                        marks[s.id] === st && st === "leave" && "border-warning bg-warning text-warning-foreground",
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {markedCount} of {students.length} marked for {niceDate(date)}
            </p>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save attendance"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Reports() {
  const [batches, members, profiles] = useSuspenseQueries({ queries: [batchesQ, batchStudentsQ, profilesQ] });
  const names = nameMap(profiles.data);
  const [batchId, setBatchId] = useState("all");
  const [period, setPeriod] = useState<Period>("daily");
  const [anchor, setAnchor] = useState(todayISO());
  const range = periodRange(period, anchor || todayISO());
  const rows = useQuery(attendanceQ(range.from, range.to));

  const data = (rows.data ?? []).filter((r) => batchId === "all" || r.batch_id === batchId);
  const total = summarize(data);
  const perStudent = members.data
    .filter((m) => batchId === "all" || m.batch_id === batchId)
    .map((m) => {
      const mine = data.filter((r) => r.student_id === m.student_id);
      return {
        id: m.student_id,
        name: names.get(m.student_id)?.full_name ?? "Student",
        batch: batches.data.find((b) => b.id === m.batch_id)?.name ?? "",
        day: mine[0]?.status,
        ...summarize(mine),
      };
    })
    .sort((a, b) => a.batch.localeCompare(b.batch) || a.name.localeCompare(b.name));

  function exportCsv() {
    downloadCsv(
      `attendance-${period}-${range.from}.csv`,
      ["Student", "Batch", "Present", "Absent", "Leave", "Days marked", "Attendance %"],
      perStudent.map((s) => [s.name, s.batch, s.present, s.absent, s.leave, s.total, s.percent ?? ""]),
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
        <Field label="Batch" htmlFor="r-batch">
          <NativeSelect id="r-batch" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
            <option value="all">All batches</option>
            {batches.data.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Report" htmlFor="r-period">
          <NativeSelect id="r-period" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </NativeSelect>
        </Field>
        <Field label="Date" htmlFor="r-date">
          <Input id="r-date" type="date" value={anchor} onChange={(e) => setAnchor(e.target.value)} className="bg-card" />
        </Field>
        <Button variant="outline" onClick={exportCsv} disabled={perStudent.length === 0}>
          <Download className="size-4" /> Download CSV
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {period === "daily" ? niceDate(range.from) : `${niceDate(range.from)} to ${niceDate(range.to)}`}
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Attendance" value={formatPercent(total.percent)} tone="primary" />
        <StatCard label="Present" value={total.present} />
        <StatCard label="Absent" value={total.absent} />
        <StatCard label="Leave" value={total.leave} />
      </div>
      {rows.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">Loading report…</p>
      ) : rows.isError ? (
        <Empty>The report could not be loaded. Please try again.</Empty>
      ) : perStudent.length === 0 ? (
        <Empty>No students to report on.</Empty>
      ) : (
        <TableWrap>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Batch</TableHead>
                {period === "daily" ? (
                  <TableHead>Status</TableHead>
                ) : (
                  <>
                    <TableHead className="text-right">Present</TableHead>
                    <TableHead className="text-right">Absent</TableHead>
                    <TableHead className="text-right">Leave</TableHead>
                    <TableHead className="text-right">Attendance</TableHead>
                  </>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {perStudent.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell>{s.batch}</TableCell>
                  {period === "daily" ? (
                    <TableCell>{s.day ? <StatusBadge status={s.day} /> : <span className="text-muted-foreground">Not marked</span>}</TableCell>
                  ) : (
                    <>
                      <TableCell className="text-right">{s.present}</TableCell>
                      <TableCell className="text-right">{s.absent}</TableCell>
                      <TableCell className="text-right">{s.leave}</TableCell>
                      <TableCell className="text-right font-medium">{formatPercent(s.percent)}</TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrap>
      )}
    </div>
  );
}

function MyAttendance() {
  const { data } = useSuspenseQuery(attendanceQ());
  const [month, setMonth] = useState("");
  const all = summarize(data);
  const shown = month ? data.filter((r) => r.date.startsWith(month)) : data;
  const shownSum = summarize(shown);

  return (
    <>
      <PageHeader title="My attendance" description="Your trainer marks attendance. You can view it here." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Attendance percentage" value={formatPercent(all.percent)} tone="primary" />
        <StatCard label="Total working days" value={all.total} />
        <StatCard label="Present days" value={all.present} />
        <StatCard label="Absent days" value={all.absent} hint={`${all.leave} on leave`} />
      </div>
      <div className="mt-6 mb-3 flex flex-wrap items-end justify-between gap-3">
        <Field label="Month" htmlFor="my-month">
          <Input id="my-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="bg-card" />
        </Field>
        {month ? (
          <p className="text-sm text-muted-foreground">
            This month: {shownSum.present} present of {shownSum.total} ({formatPercent(shownSum.percent)})
          </p>
        ) : null}
      </div>
      {shown.length === 0 ? (
        <Empty>No attendance has been marked {month ? "for this month" : "yet"}.</Empty>
      ) : (
        <TableWrap>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{niceDate(r.date)}</TableCell>
                  <TableCell><StatusBadge status={r.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrap>
      )}
    </>
  );
}
