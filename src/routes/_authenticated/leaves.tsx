import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Confirm, Empty, Field, FormError, NativeSelect, PageHeader, Panel, StatCard, StatusBadge } from "@/components/academy/bits";
import { useAct } from "@/hooks/use-act";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { niceDate, todayISO } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import { leavesQ, nameMap, ok, profilesQ, rolesQ, type LeaveRequest } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/leaves")({
  head: () => pageHead("Leave", "Apply for leave and track approvals."),
  component: LeavesPage,
});

function LeavesPage() {
  const me = useMe();
  return me.role === "admin" ? <AdminLeaves /> : <MyLeaves />;
}

function LeaveCard({ l, who, children }: { l: LeaveRequest; who?: string; children?: React.ReactNode }) {
  return (
    <li className="py-3" data-testid="leave-item">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {who ? `${who} · ` : ""}
          {niceDate(l.from_date)} to {niceDate(l.to_date)}
        </p>
        <StatusBadge status={l.status} />
      </div>
      <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{l.reason}</p>
      {l.admin_note ? <p className="mt-1 text-sm">Admin note: {l.admin_note}</p> : null}
      <p className="mt-1 text-xs text-muted-foreground">
        Applied {niceDate(l.created_at)}
        {l.decided_at ? ` · decided ${niceDate(l.decided_at)}` : ""}
      </p>
      {children}
    </li>
  );
}

function MyLeaves() {
  const me = useMe();
  const { data } = useSuspenseQuery(leavesQ);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const apply = useAct(
    async () => {
      if (!from || !to) throw new Error("Choose the first and last day of your leave.");
      if (to < from) throw new Error("The last day must be on or after the first day.");
      if (from < todayISO()) throw new Error("Leave cannot start in the past.");
      const text = reason.trim();
      if (text.length < 3) throw new Error("Give a short reason for the leave.");
      if (text.length > 1000) throw new Error("The reason must be under 1000 characters.");
      ok(await supabase.from("leave_requests").insert({ user_id: me.id, from_date: from, to_date: to, reason: text }).select());
    },
    { success: "Leave request submitted.", onDone: () => { setFrom(""); setTo(""); setReason(""); } },
  );
  const cancel = useAct(async (id: string) => ok(await supabase.from("leave_requests").delete().eq("id", id).select()), {
    success: "Leave request cancelled.",
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    apply.mutate(undefined, { onError: (err) => setError(err.message) });
  }

  return (
    <>
      <PageHeader title="Leave" description="Apply for leave and track the status of your requests." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Apply for leave">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <Field label="From" htmlFor="l-from">
                <Input id="l-from" type="date" value={from} min={todayISO()} onChange={(e) => setFrom(e.target.value)} />
              </Field>
              <Field label="To" htmlFor="l-to">
                <Input id="l-to" type="date" value={to} min={from || todayISO()} onChange={(e) => setTo(e.target.value)} />
              </Field>
            </div>
            <Field label="Reason" htmlFor="l-reason">
              <Textarea id="l-reason" value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <FormError message={error} />
            <Button type="submit" disabled={apply.isPending}>{apply.isPending ? "Submitting…" : "Submit request"}</Button>
          </form>
        </Panel>
        <Panel title="My leave history">
          {data.length === 0 ? (
            <Empty>No leave requests yet.</Empty>
          ) : (
            <ul className="divide-y">
              {data.map((l) => (
                <LeaveCard key={l.id} l={l}>
                  {l.status === "pending" ? (
                    <Confirm
                      title="Cancel this leave request?"
                      description="The request will be withdrawn."
                      actionLabel="Cancel request"
                      onConfirm={() => cancel.mutate(l.id)}
                      trigger={<Button size="sm" variant="outline" className="mt-2">Cancel request</Button>}
                    />
                  ) : null}
                </LeaveCard>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function AdminLeaves() {
  const [leaves, profiles, roles] = useSuspenseQueries({ queries: [leavesQ, profilesQ, rolesQ] });
  const names = nameMap(profiles.data);
  const [show, setShow] = useState<"pending" | "all">("pending");
  const [notes, setNotes] = useState<Record<string, string>>({});

  const decide = useAct(
    async (v: { id: string; status: "approved" | "rejected" }) => {
      const note = (notes[v.id] ?? "").trim();
      if (note.length > 500) throw new Error("The note must be under 500 characters.");
      ok(await supabase.from("leave_requests").update({ status: v.status, admin_note: note || null }).eq("id", v.id).select());
    },
    { success: "Leave request updated." },
  );

  const pending = leaves.data.filter((l) => l.status === "pending");
  const shown = show === "pending" ? pending : leaves.data;
  const who = (l: LeaveRequest) => {
    const role = roles.data.find((r) => r.user_id === l.user_id)?.role;
    return `${names.get(l.user_id)?.full_name ?? "Someone"}${role ? ` (${role})` : ""}`;
  };

  return (
    <>
      <PageHeader title="Leave requests" description="Approve or reject leave from students and trainers." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Pending" value={pending.length} {...(pending.length > 0 ? { tone: "warning" as const } : {})} />
        <StatCard label="Approved" value={leaves.data.filter((l) => l.status === "approved").length} />
        <StatCard label="Rejected" value={leaves.data.filter((l) => l.status === "rejected").length} />
        <StatCard label="All requests" value={leaves.data.length} />
      </div>
      <div className="mb-4 max-w-xs">
        <Field label="Show" htmlFor="l-show">
          <NativeSelect id="l-show" value={show} onChange={(e) => setShow(e.target.value as "pending" | "all")}>
            <option value="pending">Pending requests</option>
            <option value="all">All requests</option>
          </NativeSelect>
        </Field>
      </div>
      <Panel>
        {shown.length === 0 ? (
          <Empty>{show === "pending" ? "No requests are waiting." : "No leave requests yet."}</Empty>
        ) : (
          <ul className="divide-y">
            {shown.map((l) => (
              <LeaveCard key={l.id} l={l} who={who(l)}>
                {l.status === "pending" ? (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      aria-label={`Note for ${who(l)}`}
                      placeholder="Optional note"
                      maxLength={500}
                      value={notes[l.id] ?? ""}
                      onChange={(e) => setNotes({ ...notes, [l.id]: e.target.value })}
                      className="sm:max-w-xs"
                    />
                    <div className="flex gap-2">
                      <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate({ id: l.id, status: "approved" })}>
                        Approve
                      </Button>
                      <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ id: l.id, status: "rejected" })}>
                        Reject
                      </Button>
                    </div>
                  </div>
                ) : null}
              </LeaveCard>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
