import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQueries } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Confirm, Empty, Field, FormError, NativeSelect, PageHeader, ProgressBar, StatCard } from "@/components/academy/bits";
import { useAct } from "@/hooks/use-act";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { firstIssue } from "@/lib/account-schemas";
import { attendancePercent, formatPercent } from "@/lib/attendance";
import { niceDate } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import { batchStudentsQ, batchSummaryQ, batchesQ, nameMap, ok, profilesQ, rolesQ, sessionsQ, type Batch } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/batches")({
  head: () => pageHead("Batches", "Batches, trainers, students, sessions and attendance at a glance."),
  component: BatchesPage,
});

const batchSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a batch name").max(100, "Name must be under 100 characters"),
    description: z.string().trim().max(1000, "Description must be under 1000 characters"),
    trainer_id: z.string(),
    start_date: z.string().min(1, "Choose a start date"),
    end_date: z.string().min(1, "Choose an end date"),
  })
  .refine((v) => v.end_date >= v.start_date, { message: "The end date must be on or after the start date" });

type BatchForm = z.infer<typeof batchSchema> & { id: string | null };
const EMPTY: BatchForm = { id: null, name: "", description: "", trainer_id: "", start_date: "", end_date: "" };

function BatchesPage() {
  const me = useMe();
  const isAdmin = me.role === "admin";
  const [batches, members, profiles, sessions, summary] = useSuspenseQueries({
    queries: [batchesQ, batchStudentsQ, profilesQ, sessionsQ, batchSummaryQ],
  });
  const names = nameMap(profiles.data);
  const [form, setForm] = useState<BatchForm | null>(null);
  const [assign, setAssign] = useState<Batch | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = useAct(
    async (f: BatchForm) => {
      const parsed = batchSchema.safeParse(f);
      if (!parsed.success) throw new Error(firstIssue(parsed.error));
      const row = {
        name: parsed.data.name,
        description: parsed.data.description || null,
        trainer_id: parsed.data.trainer_id || null,
        start_date: parsed.data.start_date,
        end_date: parsed.data.end_date,
      };
      if (f.id) ok(await supabase.from("batches").update(row).eq("id", f.id).select());
      else ok(await supabase.from("batches").insert(row).select());
    },
    { success: "The batch was saved.", onDone: () => setForm(null) },
  );
  const del = useAct(async (id: string) => ok(await supabase.from("batches").delete().eq("id", id).select()), {
    success: "The batch was deleted.",
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError(null);
    save.mutate(form, { onError: (err) => setError(err.message) });
  }

  const totalCompleted = sessions.data.filter((s) => s.status === "completed").length;

  return (
    <>
      <PageHeader
        title={me.role === "student" ? "My batch" : isAdmin ? "Batches" : "My batches"}
        description="Students, trainer, dates, sessions and attendance for each batch."
        actions={
          isAdmin ? (
            <Button onClick={() => { setError(null); setForm(EMPTY); }}>
              <Plus className="size-4" /> New batch
            </Button>
          ) : undefined
        }
      />
      {me.role !== "student" ? (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total batches" value={batches.data.length} tone="primary" />
          <StatCard label="Students in batches" value={members.data.length} />
          <StatCard label="Planned sessions" value={sessions.data.length} />
          <StatCard label="Completed sessions" value={totalCompleted} hint={`${sessions.data.length - totalCompleted} pending`} />
        </div>
      ) : null}

      {batches.data.length === 0 ? (
        <Empty>{me.role === "student" ? "You are not assigned to a batch yet." : "No batches yet."}</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {batches.data.map((b) => {
            const students = members.data.filter((m) => m.batch_id === b.id);
            const bs = sessions.data.filter((s) => s.batch_id === b.id);
            const done = bs.filter((s) => s.status === "completed").length;
            const sum = summary.data.find((s) => s.batch_id === b.id);
            const pct = attendancePercent(sum?.present ?? 0, sum?.total ?? 0);
            return (
              <article key={b.id} className="rounded-xl border bg-card p-5 shadow-xs" data-testid="batch-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-semibold">{b.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {niceDate(b.start_date)} to {niceDate(b.end_date)}
                    </p>
                  </div>
                  {isAdmin ? (
                    <div className="flex shrink-0">
                      <Button variant="ghost" size="icon" aria-label={`Assign students to ${b.name}`} onClick={() => setAssign(b)}>
                        <UsersRound className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${b.name}`}
                        onClick={() => {
                          setError(null);
                          setForm({ id: b.id, name: b.name, description: b.description ?? "", trainer_id: b.trainer_id ?? "", start_date: b.start_date, end_date: b.end_date });
                        }}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Confirm
                        title={`Delete ${b.name}?`}
                        description="This also deletes the batch's attendance, sessions and coding problems. It cannot be undone."
                        onConfirm={() => del.mutate(b.id)}
                        trigger={
                          <Button variant="ghost" size="icon" aria-label={`Delete ${b.name}`}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        }
                      />
                    </div>
                  ) : null}
                </div>
                {b.description ? <p className="mt-2 text-sm text-muted-foreground">{b.description}</p> : null}
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Trainer</dt>
                    <dd className="font-medium">{(b.trainer_id && names.get(b.trainer_id)?.full_name) || "Not assigned"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Students</dt>
                    <dd className="font-medium">{me.role === "student" ? "—" : students.length}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Planned sessions</dt>
                    <dd className="font-medium">{bs.length}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Completed / pending</dt>
                    <dd className="font-medium">{done} / {bs.length - done}</dd>
                  </div>
                </dl>
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                    <span>{me.role === "student" ? "My attendance" : "Batch attendance"}</span>
                    <span>{formatPercent(pct)}</span>
                  </div>
                  <ProgressBar percent={pct} />
                </div>
                {me.role !== "student" && students.length > 0 ? (
                  <details className="mt-4 text-sm">
                    <summary className="cursor-pointer font-medium text-primary">View students</summary>
                    <ul className="mt-2 space-y-1">
                      {students.map((s) => {
                        const p = names.get(s.student_id);
                        return (
                          <li key={s.student_id} className="flex justify-between gap-3">
                            <span className="min-w-0 truncate">{p?.full_name ?? "Student"}</span>
                            <span className="min-w-0 truncate text-muted-foreground">{p?.email}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      {isAdmin ? (
        <BatchDialog form={form} setForm={setForm} error={error} submit={submit} busy={save.isPending} />
      ) : null}
      {isAdmin && assign ? <AssignDialog batch={assign} onClose={() => setAssign(null)} /> : null}
    </>
  );
}

function BatchDialog({
  form,
  setForm,
  error,
  submit,
  busy,
}: {
  form: BatchForm | null;
  setForm: (f: BatchForm | null) => void;
  error: string | null;
  submit: (e: FormEvent) => void;
  busy: boolean;
}) {
  const [profiles, roles] = useSuspenseQueries({ queries: [profilesQ, rolesQ] });
  const trainerIds = new Set(roles.data.filter((r) => r.role === "trainer").map((r) => r.user_id));
  const trainers = profiles.data.filter((p) => trainerIds.has(p.id));
  return (
    <Dialog open={form !== null} onOpenChange={(o) => { if (!o) setForm(null); }}>
      <DialogContent>
        {form ? (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <DialogHeader>
              <DialogTitle>{form.id ? "Edit batch" : "New batch"}</DialogTitle>
              <DialogDescription>Set the batch name, trainer and dates.</DialogDescription>
            </DialogHeader>
            <Field label="Batch name" htmlFor="b-name">
              <Input id="b-name" value={form.name} maxLength={100} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Description (optional)" htmlFor="b-desc">
              <Textarea id="b-desc" value={form.description} maxLength={1000} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
            <Field label="Trainer" htmlFor="b-trainer">
              <NativeSelect id="b-trainer" value={form.trainer_id} onChange={(e) => setForm({ ...form, trainer_id: e.target.value })}>
                <option value="">Not assigned</option>
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>{t.full_name}</option>
                ))}
              </NativeSelect>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start date" htmlFor="b-start">
                <Input id="b-start" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              </Field>
              <Field label="End date" htmlFor="b-end">
                <Input id="b-end" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
              </Field>
            </div>
            <FormError message={error} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AssignDialog({ batch, onClose }: { batch: Batch; onClose: () => void }) {
  const [profiles, roles, members, batches] = useSuspenseQueries({
    queries: [profilesQ, rolesQ, batchStudentsQ, batchesQ],
  });
  const studentIds = new Set(roles.data.filter((r) => r.role === "student").map((r) => r.user_id));
  const students = profiles.data.filter((p) => studentIds.has(p.id));
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(members.data.filter((m) => m.batch_id === batch.id).map((m) => m.student_id)),
  );

  const save = useAct(
    async () => {
      const current = new Set(members.data.filter((m) => m.batch_id === batch.id).map((m) => m.student_id));
      const add = [...picked].filter((id) => !current.has(id));
      const drop = [...current].filter((id) => !picked.has(id));
      if (add.length) {
        ok(await supabase.from("batch_students").upsert(add.map((student_id) => ({ student_id, batch_id: batch.id }))).select());
      }
      if (drop.length) {
        ok(await supabase.from("batch_students").delete().eq("batch_id", batch.id).in("student_id", drop).select());
      }
    },
    { success: "Students updated.", onDone: onClose },
  );

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Students in {batch.name}</DialogTitle>
          <DialogDescription>
            A student belongs to one batch. Ticking a student from another batch moves them here.
          </DialogDescription>
        </DialogHeader>
        {students.length === 0 ? (
          <Empty>Add students first.</Empty>
        ) : (
          <ul className="max-h-80 space-y-1 overflow-y-auto">
            {students.map((s) => {
              const other = members.data.find((m) => m.student_id === s.id && m.batch_id !== batch.id);
              const otherName = batches.data.find((b) => b.id === other?.batch_id)?.name;
              return (
                <li key={s.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted">
                    <Checkbox
                      checked={picked.has(s.id)}
                      onCheckedChange={(c) => {
                        const next = new Set(picked);
                        if (c === true) next.add(s.id);
                        else next.delete(s.id);
                        setPicked(next);
                      }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">{s.full_name}</span>
                    {otherName ? <span className="shrink-0 text-xs text-muted-foreground">in {otherName}</span> : null}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save students"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
