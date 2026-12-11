import { Link } from "@tanstack/react-router";
import { useSuspenseQueries } from "@tanstack/react-query";
import { useMe } from "@/hooks/use-me";
import { attendancePercent, formatPercent, summarize } from "@/lib/attendance";
import { niceDate, todayISO } from "@/lib/format";
import {
  announcementsQ,
  attendanceQ,
  batchStudentsQ,
  batchSummaryQ,
  batchesQ,
  feedbackQ,
  leavesQ,
  nameMap,
  problemsQ,
  profilesQ,
  rolesQ,
  sessionsQ,
  stockItemsQ,
  submissionsQ,
  type Batch,
  type TrainingSession,
} from "@/lib/queries";
import { Empty, PageHeader, Panel, ProgressBar, Stars, StatCard, StatusBadge } from "./bits";

function BatchAttendance({
  batches,
  summary,
}: {
  batches: Batch[];
  summary: Array<{ batch_id: string; present: number; total: number }>;
}) {
  if (batches.length === 0) return <Empty>No batches yet.</Empty>;
  return (
    <ul className="space-y-4">
      {batches.map((b) => {
        const s = summary.find((x) => x.batch_id === b.id);
        const pct = attendancePercent(s?.present ?? 0, s?.total ?? 0);
        return (
          <li key={b.id}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium">{b.name}</span>
              <span className="shrink-0 text-muted-foreground">{formatPercent(pct)}</span>
            </div>
            <ProgressBar percent={pct} />
          </li>
        );
      })}
    </ul>
  );
}

function SessionList({ sessions, batches }: { sessions: TrainingSession[]; batches: Batch[] }) {
  if (sessions.length === 0) return <Empty>Nothing scheduled.</Empty>;
  return (
    <ul className="divide-y">
      {sessions.map((s) => (
        <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <div className="min-w-0">
            <p className="truncate font-medium">{s.topic}</p>
            <p className="truncate text-xs text-muted-foreground">
              {batches.find((b) => b.id === s.batch_id)?.name ?? "Batch"}
            </p>
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">
            {niceDate(s.session_date)}
            {s.start_time ? `, ${s.start_time.slice(0, 5)}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function AdminDashboard() {
  const today = todayISO();
  const [roles, batches, todays, sessions, leaves, stock, summary] = useSuspenseQueries({
    queries: [rolesQ, batchesQ, attendanceQ(today, today), sessionsQ, leavesQ, stockItemsQ, batchSummaryQ],
  });
  const students = roles.data.filter((r) => r.role === "student").length;
  const trainers = roles.data.filter((r) => r.role === "trainer").length;
  const t = summarize(todays.data);
  const completed = sessions.data.filter((s) => s.status === "completed").length;
  const pendingLeaves = leaves.data.filter((l) => l.status === "pending").length;
  const units = stock.data.reduce((n, i) => n + i.quantity, 0);
  const low = stock.data.filter((i) => i.quantity <= i.low_stock_threshold).length;
  const upcoming = sessions.data.filter((s) => s.status === "planned" && s.session_date >= today).slice(0, 6);

  return (
    <>
      <PageHeader title="Admin dashboard" description={`Academy overview for ${niceDate(today)}`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total students" value={students} tone="primary" />
        <StatCard label="Total trainers" value={trainers} />
        <StatCard label="Total batches" value={batches.data.length} />
        <StatCard
          label="Today's attendance"
          value={formatPercent(t.percent)}
          hint={t.total ? `${t.present} present of ${t.total} marked` : "Not marked yet"}
          tone="highlight"
        />
        <StatCard label="Planned sessions" value={sessions.data.length} hint="All sessions in the plan" />
        <StatCard label="Completed sessions" value={completed} />
        <StatCard label="Pending sessions" value={sessions.data.length - completed} />
        <StatCard
          label="Pending leave requests"
          value={pendingLeaves}
          {...(pendingLeaves > 0 ? { tone: "warning" as const } : {})}
          hint={<Link to="/leaves" className="underline">Review requests</Link>}
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Batch-wise attendance">
          <BatchAttendance batches={batches.data} summary={summary.data} />
        </Panel>
        <div className="space-y-6">
          <Panel
            title="Stock availability"
            action={<Link to="/stock" className="text-sm text-primary underline">Open register</Link>}
          >
            <p className="text-sm text-muted-foreground">
              <span className="font-display text-2xl font-semibold text-foreground">{units}</span> units
              available across {stock.data.length} items
              {low > 0 ? `, ${low} running low` : ""}.
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {stock.data.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2">
                  <span className="min-w-0 truncate">{i.name}</span>
                  <span className={i.quantity <= i.low_stock_threshold ? "font-semibold text-destructive" : "font-semibold"}>
                    {i.quantity}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Upcoming sessions">
            <SessionList sessions={upcoming} batches={batches.data} />
          </Panel>
        </div>
      </div>
    </>
  );
}

export function TrainerDashboard() {
  const me = useMe();
  const today = todayISO();
  const [batches, members, todays, sessions, submissions, summary] = useSuspenseQueries({
    queries: [batchesQ, batchStudentsQ, attendanceQ(today, today), sessionsQ, submissionsQ, batchSummaryQ],
  });
  const t = summarize(todays.data);
  const completed = sessions.data.filter((s) => s.status === "completed").length;
  const upcoming = sessions.data.filter((s) => s.status === "planned" && s.session_date >= today);
  const pendingSubs = submissions.data.filter((s) => s.status === "submitted" && s.problem_id).length;
  const overall = summary.data.reduce(
    (acc, s) => ({ present: acc.present + s.present, total: acc.total + s.total }),
    { present: 0, total: 0 },
  );

  return (
    <>
      <PageHeader title={`Welcome, ${me.full_name}`} description="Your batches and training activity" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Assigned batches" value={batches.data.length} tone="primary" />
        <StatCard label="Total students" value={members.data.length} />
        <StatCard
          label="Today's attendance"
          value={t.total ? `${t.present}/${t.total}` : "—"}
          hint={t.total ? `${members.data.length - t.total} not marked yet` : <Link to="/attendance" className="underline">Mark attendance</Link>}
          tone="highlight"
        />
        <StatCard
          label="Attendance summary"
          value={formatPercent(attendancePercent(overall.present, overall.total))}
          hint="Across all your batches"
        />
        <StatCard label="Planned sessions" value={sessions.data.length} />
        <StatCard label="Completed sessions" value={completed} />
        <StatCard label="Upcoming sessions" value={upcoming.length} />
        <StatCard
          label="Pending coding submissions"
          value={pendingSubs}
          {...(pendingSubs > 0 ? { tone: "warning" as const } : {})}
          hint={<Link to="/coding" className="underline">Review</Link>}
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Attendance by batch">
          <BatchAttendance batches={batches.data} summary={summary.data} />
        </Panel>
        <Panel title="Upcoming sessions">
          <SessionList sessions={upcoming.slice(0, 6)} batches={batches.data} />
        </Panel>
      </div>
    </>
  );
}

export function StudentDashboard() {
  const me = useMe();
  const today = todayISO();
  const [batches, profiles, attendance, sessions, leaves, problems, submissions, feedback, announcements] =
    useSuspenseQueries({
      queries: [batchesQ, profilesQ, attendanceQ(), sessionsQ, leavesQ, problemsQ, submissionsQ, feedbackQ, announcementsQ],
    });
  const batch = batches.data[0];
  const names = nameMap(profiles.data);
  const trainer = batch?.trainer_id ? names.get(batch.trainer_id) : undefined;
  const a = summarize(attendance.data);
  const completed = sessions.data.filter((s) => s.status === "completed");
  const upcoming = sessions.data.filter((s) => s.status === "planned" && s.session_date >= today);
  const mine = feedback.data.filter((f) => f.author_id === me.id);

  return (
    <>
      <PageHeader
        title={`Hello, ${me.full_name}`}
        description={batch ? `${batch.name} · ${niceDate(batch.start_date)} to ${niceDate(batch.end_date)}` : "You are not assigned to a batch yet."}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Attendance percentage" value={formatPercent(a.percent)} tone="primary" hint={`${a.total} working days`} />
        <StatCard label="Present days" value={a.present} />
        <StatCard label="Absent days" value={a.absent} hint={a.leave ? `${a.leave} on leave` : "No leave days"} />
        <StatCard label="My batch" value={<span className="text-xl">{batch?.name ?? "—"}</span>} hint={`Trainer: ${trainer?.full_name ?? "Not assigned"}`} tone="highlight" />
        <StatCard label="Total sessions" value={sessions.data.length} />
        <StatCard label="Completed sessions" value={completed.length} />
        <StatCard label="Upcoming sessions" value={upcoming.length} />
        <StatCard label="Coding assignments" value={problems.data.length} hint={<Link to="/coding" className="underline">Open coding platform</Link>} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Upcoming sessions" action={<Link to="/sessions" className="text-sm text-primary underline">All sessions</Link>}>
          <SessionList sessions={upcoming.slice(0, 5)} batches={batches.data} />
        </Panel>
        <Panel title="Announcements">
          {announcements.data.length === 0 ? (
            <Empty>No announcements.</Empty>
          ) : (
            <ul className="space-y-3">
              {announcements.data.slice(0, 3).map((n) => (
                <li key={n.id} className="rounded-lg bg-muted p-3">
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-muted-foreground">{n.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{niceDate(n.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="My leave requests" action={<Link to="/leaves" className="text-sm text-primary underline">Apply</Link>}>
          {leaves.data.length === 0 ? (
            <Empty>No leave requests.</Empty>
          ) : (
            <ul className="divide-y">
              {leaves.data.slice(0, 4).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate">
                    {niceDate(l.from_date)} to {niceDate(l.to_date)}
                  </span>
                  <StatusBadge status={l.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Coding assignments">
          {problems.data.length === 0 ? (
            <Empty>No coding problems assigned.</Empty>
          ) : (
            <ul className="divide-y">
              {problems.data.slice(0, 5).map((p) => {
                const sub = submissions.data.find((s) => s.problem_id === p.id);
                return (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0 truncate font-medium">{p.title}</span>
                    <StatusBadge status={sub ? sub.status : "planned"} label={sub ? sub.status : "to do"} />
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel title="Feedback history" className="lg:col-span-2">
          {mine.length === 0 ? (
            <Empty>You have not submitted feedback yet.</Empty>
          ) : (
            <ul className="divide-y">
              {mine.slice(0, 4).map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate">
                    {f.kind === "trainer" ? "Trainer" : "Session"}: {f.comment || "No comment"}
                  </span>
                  <Stars value={f.rating} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
