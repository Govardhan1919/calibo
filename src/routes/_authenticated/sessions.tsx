import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQueries } from "@tanstack/react-query";
import { Check, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Confirm, Empty, Field, FormError, NativeSelect, PageHeader, ProgressBar, StatCard, StatusBadge } from "@/components/academy/bits";
import { useAct } from "@/hooks/use-act";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { firstIssue } from "@/lib/account-schemas";
import { attendancePercent } from "@/lib/attendance";
import { niceDate, todayISO } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import { batchesQ, ok, sessionsQ, type TrainingSession } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/sessions")({
  head: () => pageHead("Training sessions", "Session plans, topics and planned versus completed sessions."),
  component: SessionsPage,
});

const sessionSchema = z.object({
  batch_id: z.string().uuid("Choose a batch"),
  topic: z.string().trim().min(1, "Enter the session topic").max(200, "Topic must be under 200 characters"),
  description: z.string().trim().max(2000, "Description must be under 2000 characters"),
  session_date: z.string().min(1, "Choose the session date"),
  start_time: z.string(),
});
type SessionForm = z.infer<typeof sessionSchema> & { id: string | null };

function SessionsPage() {
  const me = useMe();
  const canEdit = me.role !== "student";
  const [batches, sessions] = useSuspenseQueries({ queries: [batchesQ, sessionsQ] });
  const [batchId, setBatchId] = useState("all");
  const [form, setForm] = useState<SessionForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const today = todayISO();

  const list = sessions.data.filter((s) => batchId === "all" || s.batch_id === batchId);
  const completed = list.filter((s) => s.status === "completed");
  const planned = list.filter((s) => s.status === "planned");
  const upcoming = planned.filter((s) => s.session_date >= today);

  const save = useAct(
    async (f: SessionForm) => {
      const parsed = sessionSchema.safeParse(f);
      if (!parsed.success) throw new Error(firstIssue(parsed.error));
      const row = {
        batch_id: parsed.data.batch_id,
        topic: parsed.data.topic,
        description: parsed.data.description || null,
        session_date: parsed.data.session_date,
        start_time: parsed.data.start_time || null,
      };
      if (f.id) ok(await supabase.from("training_sessions").update(row).eq("id", f.id).select());
      else ok(await supabase.from("training_sessions").insert(row).select());
    },
    { success: "The session was saved.", onDone: () => setForm(null) },
  );
  const setStatus = useAct(
    async (v: { id: string; status: "planned" | "completed" }) =>
      ok(await supabase.from("training_sessions").update({ status: v.status }).eq("id", v.id).select()),
    { success: "Session updated." },
  );
  const del = useAct(async (id: string) => ok(await supabase.from("training_sessions").delete().eq("id", id).select()), {
    success: "The session was deleted.",
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError(null);
    save.mutate(form, { onError: (err) => setError(err.message) });
  }

  const row = (s: TrainingSession) => (
    <li key={s.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between" data-testid="session-row">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{s.topic}</p>
          <StatusBadge status={s.status} />
        </div>
        <p className="text-xs text-muted-foreground">
          {niceDate(s.session_date)}
          {s.start_time ? `, ${s.start_time.slice(0, 5)}` : ""} · {batches.data.find((b) => b.id === s.batch_id)?.name ?? "Batch"}
        </p>
        {s.description ? <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{s.description}</p> : null}
      </div>
      {canEdit ? (
        <div className="flex shrink-0 items-center gap-1">
          {s.status === "planned" ? (
            <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: s.id, status: "completed" })} aria-label={`Mark ${s.topic} completed`}>
              <Check className="size-4" /> Mark completed
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setStatus.mutate({ id: s.id, status: "planned" })} aria-label={`Reopen ${s.topic}`}>
              <RotateCcw className="size-4" /> Reopen
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Edit ${s.topic}`}
            onClick={() => {
              setError(null);
              setForm({ id: s.id, batch_id: s.batch_id, topic: s.topic, description: s.description ?? "", session_date: s.session_date, start_time: s.start_time?.slice(0, 5) ?? "" });
            }}
          >
            <Pencil className="size-4" />
          </Button>
          <Confirm
            title="Delete this session?"
            description="The session and any feedback about it will be removed."
            onConfirm={() => del.mutate(s.id)}
            trigger={
              <Button variant="ghost" size="icon" aria-label={`Delete ${s.topic}`}>
                <Trash2 className="size-4 text-destructive" />
              </Button>
            }
          />
        </div>
      ) : null}
    </li>
  );

  return (
    <>
      <PageHeader
        title="Training sessions"
        description="Session plans with topics, dates and completion status."
        actions={
          canEdit ? (
            <Button
              disabled={batches.data.length === 0}
              onClick={() => {
                setError(null);
                setForm({ id: null, batch_id: batchId !== "all" ? batchId : (batches.data[0]?.id ?? ""), topic: "", description: "", session_date: today, start_time: "" });
              }}
            >
              <Plus className="size-4" /> Plan session
            </Button>
          ) : undefined
        }
      />
      {me.role !== "student" ? (
        <div className="mb-4 max-w-xs">
          <Field label="Batch" htmlFor="s-filter">
            <NativeSelect id="s-filter" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="all">All batches</option>
              {batches.data.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </NativeSelect>
          </Field>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Planned sessions" value={list.length} tone="primary" hint="Total in the plan" />
        <StatCard label="Completed" value={completed.length} />
        <StatCard label="Pending" value={planned.length} />
        <StatCard label="Upcoming" value={upcoming.length} />
      </div>
      <div className="mt-4 rounded-xl border bg-card p-4 shadow-xs">
        <div className="mb-2 flex justify-between text-sm">
          <span className="font-medium">Planned versus completed</span>
          <span className="text-muted-foreground">
            {completed.length} of {list.length} completed
          </span>
        </div>
        <ProgressBar percent={attendancePercent(completed.length, list.length)} />
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Planned</h2>
      {planned.length === 0 ? <Empty>No planned sessions.</Empty> : <ul className="divide-y rounded-xl border bg-card shadow-xs">{planned.map(row)}</ul>}
      <h2 className="mt-8 mb-3 text-lg font-semibold">Completed</h2>
      {completed.length === 0 ? (
        <Empty>No completed sessions yet.</Empty>
      ) : (
        <ul className="divide-y rounded-xl border bg-card shadow-xs">{[...completed].reverse().map(row)}</ul>
      )}

      <Dialog open={form !== null} onOpenChange={(o) => { if (!o) setForm(null); }}>
        <DialogContent>
          {form ? (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <DialogHeader>
                <DialogTitle>{form.id ? "Edit session" : "Plan a session"}</DialogTitle>
                <DialogDescription>Assign the session to a batch and set its date and topic.</DialogDescription>
              </DialogHeader>
              <Field label="Batch" htmlFor="s-batch">
                <NativeSelect id="s-batch" value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })}>
                  {batches.data.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Topic" htmlFor="s-topic">
                <Input id="s-topic" value={form.topic} maxLength={200} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
              </Field>
              <Field label="Description (optional)" htmlFor="s-desc">
                <Textarea id="s-desc" value={form.description} maxLength={2000} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date" htmlFor="s-date">
                  <Input id="s-date" type="date" value={form.session_date} onChange={(e) => setForm({ ...form, session_date: e.target.value })} />
                </Field>
                <Field label="Start time (optional)" htmlFor="s-time">
                  <Input id="s-time" type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
                </Field>
              </div>
              <FormError message={error} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
                <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
