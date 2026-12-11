import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQueries } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Confirm, Empty, Field, FormError, NativeSelect, PageHeader, Panel, StarInput, Stars, StatCard } from "@/components/academy/bits";
import { useAct } from "@/hooks/use-act";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { niceDate } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import { batchStudentsQ, batchesQ, feedbackQ, nameMap, ok, profilesQ, sessionsQ, type Feedback } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/feedback")({
  head: () => pageHead("Feedback", "Ratings and comments about trainers, sessions and students."),
  component: FeedbackPage,
});

const KIND_LABEL: Record<Feedback["kind"], string> = {
  trainer: "About a trainer",
  session: "About a session",
  student: "About a student",
};

function FeedbackPage() {
  const me = useMe();
  const [feedback, profiles, sessions, batches, members] = useSuspenseQueries({
    queries: [feedbackQ, profilesQ, sessionsQ, batchesQ, batchStudentsQ],
  });
  const names = nameMap(profiles.data);
  const [filter, setFilter] = useState<"all" | Feedback["kind"]>("all");

  const del = useAct(async (id: string) => ok(await supabase.from("feedback").delete().eq("id", id).select()), {
    success: "Feedback deleted.",
  });

  const subject = (f: Feedback) => {
    if (f.kind === "session") return sessions.data.find((s) => s.id === f.session_id)?.topic ?? "Session";
    return (f.target_user_id && names.get(f.target_user_id)?.full_name) || (f.kind === "trainer" ? "Trainer" : "Student");
  };

  const list = (items: Feedback[], empty: string, canDelete: boolean) =>
    items.length === 0 ? (
      <Empty>{empty}</Empty>
    ) : (
      <ul className="divide-y">
        {items.map((f) => (
          <li key={f.id} className="py-3" data-testid="feedback-item">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">
                {KIND_LABEL[f.kind]}: {subject(f)}
              </p>
              <span className="flex items-center gap-2">
                <Stars value={f.rating} />
                {canDelete ? (
                  <Confirm
                    title="Delete this feedback?"
                    description="It will be removed for everyone."
                    onConfirm={() => del.mutate(f.id)}
                    trigger={
                      <Button variant="ghost" size="icon" aria-label="Delete feedback">
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    }
                  />
                ) : null}
              </span>
            </div>
            {f.comment ? <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{f.comment}</p> : null}
            <p className="mt-1 text-xs text-muted-foreground">
              {f.author_id === me.id ? "You" : (names.get(f.author_id)?.full_name ?? "Someone")} · {niceDate(f.created_at)}
            </p>
          </li>
        ))}
      </ul>
    );

  if (me.role === "admin") {
    const shown = feedback.data.filter((f) => filter === "all" || f.kind === filter);
    const avg = shown.length ? (shown.reduce((n, f) => n + f.rating, 0) / shown.length).toFixed(1) : "—";
    return (
      <>
        <PageHeader title="Feedback" description="All feedback submitted by students and trainers." />
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Feedback entries" value={shown.length} tone="primary" />
          <StatCard label="Average rating" value={avg} hint="Out of 5" />
        </div>
        <div className="mb-4 max-w-xs">
          <Field label="Show" htmlFor="f-filter">
            <NativeSelect id="f-filter" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
              <option value="all">All feedback</option>
              <option value="trainer">About trainers</option>
              <option value="session">About sessions</option>
              <option value="student">About students</option>
            </NativeSelect>
          </Field>
        </div>
        <Panel>{list(shown, "No feedback yet.", true)}</Panel>
      </>
    );
  }

  const given = feedback.data.filter((f) => f.author_id === me.id);
  const received = feedback.data.filter((f) => f.author_id !== me.id);

  return (
    <>
      <PageHeader
        title="Feedback"
        description={me.role === "student" ? "Rate your trainer and sessions." : "See student feedback and give feedback about students."}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Give feedback">
          {me.role === "student" ? (
            <StudentForm
              trainer={batches.data[0]?.trainer_id ? { id: batches.data[0].trainer_id, name: names.get(batches.data[0].trainer_id)?.full_name ?? "My trainer" } : null}
              sessions={sessions.data.map((s) => ({ id: s.id, label: `${s.topic} (${niceDate(s.session_date)})` }))}
            />
          ) : (
            <TrainerForm
              students={members.data
                .map((m) => ({ id: m.student_id, name: names.get(m.student_id)?.full_name ?? "Student" }))
                .sort((a, b) => a.name.localeCompare(b.name))}
            />
          )}
        </Panel>
        <div className="space-y-6">
          <Panel title={me.role === "student" ? "Feedback from my trainer" : "Feedback from students"}>
            {list(received, "Nothing received yet.", false)}
          </Panel>
          <Panel title="Feedback I gave">{list(given, "You have not given feedback yet.", true)}</Panel>
        </div>
      </div>
    </>
  );
}

function useSubmitFeedback(reset: () => void) {
  const me = useMe();
  return useAct(
    async (v: { kind: Feedback["kind"]; target_user_id: string | null; session_id: string | null; rating: number; comment: string }) => {
      if (v.rating < 1 || v.rating > 5) throw new Error("Choose a rating from 1 to 5 stars.");
      if (v.comment.length > 1000) throw new Error("The comment must be under 1000 characters.");
      if (v.kind === "session" ? !v.session_id : !v.target_user_id) throw new Error("Choose who or what the feedback is about.");
      ok(
        await supabase
          .from("feedback")
          .insert({ author_id: me.id, kind: v.kind, target_user_id: v.target_user_id, session_id: v.session_id, rating: v.rating, comment: v.comment.trim() || null })
          .select(),
      );
    },
    { success: "Thank you, your feedback was submitted.", onDone: reset },
  );
}

function StudentForm({ trainer, sessions }: { trainer: { id: string; name: string } | null; sessions: Array<{ id: string; label: string }> }) {
  const [kind, setKind] = useState<"trainer" | "session">("trainer");
  const [sessionId, setSessionId] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = useSubmitFeedback(() => { setRating(0); setComment(""); });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    submit.mutate(
      { kind, target_user_id: kind === "trainer" ? (trainer?.id ?? null) : null, session_id: kind === "session" ? sessionId || null : null, rating, comment },
      { onError: (err) => setError(err.message) },
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="Feedback about" htmlFor="fb-kind">
        <NativeSelect id="fb-kind" value={kind} onChange={(e) => setKind(e.target.value as "trainer" | "session")}>
          <option value="trainer">My trainer{trainer ? ` (${trainer.name})` : ""}</option>
          <option value="session">A training session</option>
        </NativeSelect>
      </Field>
      {kind === "session" ? (
        <Field label="Session" htmlFor="fb-session">
          <NativeSelect id="fb-session" value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
            <option value="">Choose a session</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </NativeSelect>
        </Field>
      ) : !trainer ? (
        <p className="text-sm text-muted-foreground">Your batch has no trainer assigned yet.</p>
      ) : null}
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Rating</p>
        <StarInput value={rating} onChange={setRating} />
      </div>
      <Field label="Comments (optional)" htmlFor="fb-comment">
        <Textarea id="fb-comment" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={submit.isPending}>{submit.isPending ? "Submitting…" : "Submit feedback"}</Button>
    </form>
  );
}

function TrainerForm({ students }: { students: Array<{ id: string; name: string }> }) {
  const [studentId, setStudentId] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = useSubmitFeedback(() => { setRating(0); setComment(""); });

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        submit.mutate({ kind: "student", target_user_id: studentId || null, session_id: null, rating, comment }, { onError: (err) => setError(err.message) });
      }}
    >
      <Field label="Student" htmlFor="fb-student">
        <NativeSelect id="fb-student" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          <option value="">Choose a student</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </NativeSelect>
      </Field>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Rating</p>
        <StarInput value={rating} onChange={setRating} />
      </div>
      <Field label="Comments (optional)" htmlFor="fb-comment">
        <Textarea id="fb-comment" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={submit.isPending}>{submit.isPending ? "Submitting…" : "Submit feedback"}</Button>
    </form>
  );
}
