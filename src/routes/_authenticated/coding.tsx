import { Suspense, lazy, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQueries } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Play, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Confirm, Empty, Field, FormError, NativeSelect, PageHeader, Panel, StatusBadge, TableWrap } from "@/components/academy/bits";
import { useAct } from "@/hooks/use-act";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { firstIssue } from "@/lib/account-schemas";
import { runCode } from "@/lib/code-runner.functions";
import { friendlyError, niceDate, niceDateTime } from "@/lib/format";
import { LANGUAGES, languageLabel, starterFor, type LanguageId, type RunResult } from "@/lib/languages";
import { pageHead } from "@/lib/page-head";
import { batchesQ, nameMap, ok, problemsQ, profilesQ, submissionsQ, type CodingProblem, type Submission } from "@/lib/queries";
import { cn } from "@/lib/utils";

const CodeEditor = lazy(() => import("@/components/academy/code-editor"));

export const Route = createFileRoute("/_authenticated/coding")({
  head: () => pageHead("Coding platform", "Write, run and submit programs, and review coding submissions."),
  component: CodingPage,
});

function CodingPage() {
  const me = useMe();
  return me.role === "student" ? <StudentCoding /> : <StaffCoding />;
}

function EditorBox(props: { value: string; onChange?: (v: string) => void; language: string; readOnly?: boolean; height?: string }) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-muted" role="status" aria-label="Loading editor" />}>
      <CodeEditor {...props} />
    </Suspense>
  );
}

function outputText(r: RunResult): string {
  return [r.compileError && `Compilation error:\n${r.compileError}`, r.stdout, r.stderr && `Error:\n${r.stderr}`]
    .filter(Boolean)
    .join("\n")
    .trim();
}

function OutputPanel({ result, running }: { result: RunResult | null; running: boolean }) {
  return (
    <div className="rounded-lg border bg-foreground p-3 font-mono text-sm text-background" aria-live="polite" data-testid="run-output">
      <p className="mb-2 text-xs tracking-wide uppercase opacity-60">Output</p>
      {running ? (
        <p className="opacity-70">Running…</p>
      ) : !result ? (
        <p className="opacity-70">Run your program to see its output here.</p>
      ) : result.error ? (
        <p className="text-warning">{result.error}</p>
      ) : (
        <>
          {result.compileError ? (
            <pre className="mb-2 overflow-x-auto whitespace-pre-wrap text-destructive brightness-150" data-testid="compile-error">
              <span className="font-semibold">Compilation error{"\n"}</span>
              {result.compileError}
            </pre>
          ) : null}
          {result.stdout ? <pre className="overflow-x-auto whitespace-pre-wrap">{result.stdout}</pre> : null}
          {result.stderr ? (
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-warning">{result.stderr}</pre>
          ) : null}
          {!result.compileError && !result.stdout && !result.stderr ? <p className="opacity-70">The program finished with no output.</p> : null}
        </>
      )}
    </div>
  );
}

function StudentCoding() {
  const me = useMe();
  const [problems, submissions] = useSuspenseQueries({ queries: [problemsQ, submissionsQ] });
  const run = useServerFn(runCode);
  const [problemId, setProblemId] = useState<string | null>(null);
  const [language, setLanguage] = useState<LanguageId>("python");
  const [code, setCode] = useState(starterFor("python"));
  const [stdin, setStdin] = useState("");
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);

  const problem = problems.data.find((p) => p.id === problemId) ?? null;
  const mine = submissions.data.filter((s) => s.student_id === me.id && s.problem_id === problemId);

  async function execute(): Promise<RunResult | null> {
    if (!code.trim()) {
      toast.error("Write some code first.");
      return null;
    }
    if (code.length > 20000) {
      toast.error("The program is too long (20,000 characters at most).");
      return null;
    }
    setRunning(true);
    try {
      const r = await run({ data: { language, code, stdin } });
      setResult(r);
      return r;
    } catch (e) {
      toast.error(friendlyError(e));
      return null;
    } finally {
      setRunning(false);
    }
  }

  const submit = useAct(
    async () => {
      const r = await execute();
      if (!r) throw new Error("The program could not be run, so it was not saved.");
      if (r.error) throw new Error(r.error);
      ok(
        await supabase
          .from("code_submissions")
          .insert({
            problem_id: problemId,
            student_id: me.id,
            language,
            code,
            stdin: stdin || null,
            output: outputText(r).slice(0, 20000) || null,
            has_error: Boolean(r.compileError || r.stderr),
          })
          .select(),
      );
    },
    { success: "Submission saved." },
  );

  function changeLanguage(next: LanguageId) {
    // Swap the starter only while the editor still holds an untouched starter.
    if (!code.trim() || code === starterFor(language)) setCode(starterFor(next));
    setLanguage(next);
  }

  return (
    <>
      <PageHeader title="Coding platform" description="Write a program, run it, and save your submission." />
      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <Panel title="Problems">
          <ul className="space-y-1">
            <li>
              <button
                type="button"
                onClick={() => { setProblemId(null); setResult(null); }}
                className={cn("w-full rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-muted", problemId === null && "bg-secondary text-secondary-foreground")}
              >
                Free practice
              </button>
            </li>
            {problems.data.map((p) => {
              const sub = submissions.data.find((s) => s.student_id === me.id && s.problem_id === p.id);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => { setProblemId(p.id); setResult(null); }}
                    className={cn("flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted", problemId === p.id && "bg-secondary text-secondary-foreground")}
                  >
                    <span className="min-w-0 truncate font-medium">{p.title}</span>
                    <StatusBadge status={sub ? sub.status : "planned"} label={sub ? sub.status : "to do"} />
                  </button>
                </li>
              );
            })}
          </ul>
          {problems.data.length === 0 ? <p className="mt-3 text-xs text-muted-foreground">Your trainer has not assigned any problems yet.</p> : null}
        </Panel>

        <div className="min-w-0 space-y-4">
          {problem ? (
            <Panel title={problem.title}>
              <p className="text-sm whitespace-pre-line">{problem.description}</p>
              {problem.due_date ? <p className="mt-2 text-xs text-muted-foreground">Due {niceDate(problem.due_date)}</p> : null}
            </Panel>
          ) : null}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-56">
              <Field label="Language" htmlFor="c-lang">
                <NativeSelect id="c-lang" value={language} onChange={(e) => changeLanguage(e.target.value as LanguageId)}>
                  {LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>{l.label}</option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => void execute()} disabled={running || submit.isPending}>
                <Play className="size-4" /> Run
              </Button>
              <Button onClick={() => submit.mutate()} disabled={running || submit.isPending}>
                <Save className="size-4" /> {submit.isPending ? "Saving…" : "Save submission"}
              </Button>
            </div>
          </div>
          <EditorBox value={code} onChange={setCode} language={language} />
          <Field label="Program input (optional)" htmlFor="c-stdin" hint="Text your program reads from standard input.">
            <Textarea id="c-stdin" value={stdin} maxLength={5000} onChange={(e) => setStdin(e.target.value)} rows={2} className="bg-card font-mono" />
          </Field>
          <OutputPanel result={result} running={running} />

          <Panel title={problem ? "My submissions for this problem" : "My practice submissions"}>
            {mine.length === 0 ? (
              <Empty>No saved submissions yet.</Empty>
            ) : (
              <ul className="divide-y">
                {mine.map((s) => (
                  <li key={s.id} className="py-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {niceDateTime(s.created_at)} · {languageLabel(s.language)}
                      </span>
                      <span className="flex items-center gap-2">
                        {s.score !== null ? <span className="font-semibold">{s.score}/100</span> : null}
                        <StatusBadge status={s.status} />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setLanguage(s.language as LanguageId); setCode(s.code); setStdin(s.stdin ?? ""); }}
                        >
                          Load code
                        </Button>
                      </span>
                    </div>
                    {s.review_comment ? (
                      <p className="mt-1 rounded-md bg-muted px-3 py-2 text-muted-foreground">Trainer: {s.review_comment}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

const problemSchema = z.object({
  batch_id: z.string().uuid("Choose a batch"),
  title: z.string().trim().min(1, "Enter a title").max(200, "Title must be under 200 characters"),
  description: z.string().trim().min(1, "Describe the problem").max(5000, "Description must be under 5000 characters"),
  due_date: z.string(),
});
type ProblemForm = z.infer<typeof problemSchema> & { id: string | null };

function StaffCoding() {
  const [batches, problems, submissions, profiles] = useSuspenseQueries({
    queries: [batchesQ, problemsQ, submissionsQ, profilesQ],
  });
  const names = nameMap(profiles.data);
  const [form, setForm] = useState<ProblemForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<Submission | null>(null);
  const [onlyPending, setOnlyPending] = useState(true);

  const save = useAct(
    async (f: ProblemForm) => {
      const parsed = problemSchema.safeParse(f);
      if (!parsed.success) throw new Error(firstIssue(parsed.error));
      const row = { batch_id: parsed.data.batch_id, title: parsed.data.title, description: parsed.data.description, due_date: parsed.data.due_date || null };
      if (f.id) ok(await supabase.from("coding_problems").update(row).eq("id", f.id).select());
      else ok(await supabase.from("coding_problems").insert(row).select());
    },
    { success: "The problem was saved.", onDone: () => setForm(null) },
  );
  const del = useAct(async (id: string) => ok(await supabase.from("coding_problems").delete().eq("id", id).select()), {
    success: "The problem was deleted.",
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError(null);
    save.mutate(form, { onError: (err) => setError(err.message) });
  }

  const assigned = submissions.data.filter((s) => s.problem_id);
  const shown = assigned.filter((s) => !onlyPending || s.status === "submitted");
  const titleOf = (p: CodingProblem | undefined) => p?.title ?? "Problem";

  return (
    <>
      <PageHeader
        title="Coding platform"
        description="Assign coding problems and review student submissions."
        actions={
          <Button
            disabled={batches.data.length === 0}
            onClick={() => { setError(null); setForm({ id: null, batch_id: batches.data[0]?.id ?? "", title: "", description: "", due_date: "" }); }}
          >
            <Plus className="size-4" /> Assign problem
          </Button>
        }
      />
      <Tabs defaultValue="submissions">
        <TabsList>
          <TabsTrigger value="submissions">Submissions</TabsTrigger>
          <TabsTrigger value="problems">Problems</TabsTrigger>
        </TabsList>
        <TabsContent value="submissions" className="mt-4 space-y-3">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} className="size-4 accent-primary" />
            Show only submissions waiting for review
          </label>
          {shown.length === 0 ? (
            <Empty>{onlyPending ? "No submissions are waiting for review." : "No submissions yet."}</Empty>
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Problem</TableHead>
                    <TableHead>Language</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{names.get(s.student_id)?.full_name ?? "Student"}</TableCell>
                      <TableCell>{titleOf(problems.data.find((p) => p.id === s.problem_id))}</TableCell>
                      <TableCell>{languageLabel(s.language)}</TableCell>
                      <TableCell className="whitespace-nowrap">{niceDateTime(s.created_at)}</TableCell>
                      <TableCell>
                        <StatusBadge status={s.status} />
                        {s.score !== null ? <span className="ml-2 text-xs">{s.score}/100</span> : null}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => setReview(s)}>
                          {s.status === "submitted" ? "Review" : "View"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          )}
        </TabsContent>
        <TabsContent value="problems" className="mt-4">
          {problems.data.length === 0 ? (
            <Empty>No coding problems assigned yet.</Empty>
          ) : (
            <ul className="space-y-3">
              {problems.data.map((p) => (
                <li key={p.id} className="rounded-xl border bg-card p-4 shadow-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-semibold">{p.title}</h2>
                      <p className="text-xs text-muted-foreground">
                        {batches.data.find((b) => b.id === p.batch_id)?.name ?? "Batch"}
                        {p.due_date ? ` · due ${niceDate(p.due_date)}` : ""} · {submissions.data.filter((s) => s.problem_id === p.id).length} submissions
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      <Button variant="ghost" size="icon" aria-label={`Edit ${p.title}`} onClick={() => { setError(null); setForm({ id: p.id, batch_id: p.batch_id, title: p.title, description: p.description, due_date: p.due_date ?? "" }); }}>
                        <Pencil className="size-4" />
                      </Button>
                      <Confirm
                        title={`Delete "${p.title}"?`}
                        description="The problem and all submissions for it will be removed."
                        onConfirm={() => del.mutate(p.id)}
                        trigger={
                          <Button variant="ghost" size="icon" aria-label={`Delete ${p.title}`}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        }
                      />
                    </div>
                  </div>
                  <p className="mt-2 text-sm whitespace-pre-line text-muted-foreground">{p.description}</p>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={form !== null} onOpenChange={(o) => { if (!o) setForm(null); }}>
        <DialogContent>
          {form ? (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <DialogHeader>
                <DialogTitle>{form.id ? "Edit problem" : "Assign a coding problem"}</DialogTitle>
                <DialogDescription>Students in the chosen batch will see this problem.</DialogDescription>
              </DialogHeader>
              <Field label="Batch" htmlFor="cp-batch">
                <NativeSelect id="cp-batch" value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })}>
                  {batches.data.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Title" htmlFor="cp-title">
                <Input id="cp-title" value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              <Field label="Problem statement" htmlFor="cp-desc">
                <Textarea id="cp-desc" rows={5} value={form.description} maxLength={5000} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
              <Field label="Due date (optional)" htmlFor="cp-due">
                <Input id="cp-due" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
              </Field>
              <FormError message={error} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
                <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {review ? (
        <ReviewDialog
          submission={review}
          student={names.get(review.student_id)?.full_name ?? "Student"}
          problem={titleOf(problems.data.find((p) => p.id === review.problem_id))}
          onClose={() => setReview(null)}
        />
      ) : null}
    </>
  );
}

function ReviewDialog({ submission, student, problem, onClose }: { submission: Submission; student: string; problem: string; onClose: () => void }) {
  const [score, setScore] = useState(submission.score?.toString() ?? "");
  const [comment, setComment] = useState(submission.review_comment ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = useAct(
    async () => {
      const n = score.trim() === "" ? null : Number(score);
      if (n !== null && (!Number.isInteger(n) || n < 0 || n > 100)) throw new Error("The score must be a whole number from 0 to 100.");
      if (comment.length > 2000) throw new Error("The comment must be under 2000 characters.");
      ok(
        await supabase
          .from("code_submissions")
          .update({ status: "reviewed", score: n, review_comment: comment.trim() || null })
          .eq("id", submission.id)
          .select(),
      );
    },
    { success: "Review saved.", onDone: onClose },
  );

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{problem}</DialogTitle>
          <DialogDescription>
            {student} · {languageLabel(submission.language)} · {niceDateTime(submission.created_at)}
          </DialogDescription>
        </DialogHeader>
        <EditorBox value={submission.code} language={submission.language} readOnly height="260px" />
        <div className="rounded-lg border bg-foreground p-3 font-mono text-sm text-background">
          <p className="mb-2 text-xs tracking-wide uppercase opacity-60">Output when submitted</p>
          <pre className="overflow-x-auto whitespace-pre-wrap">{submission.output || "No output"}</pre>
        </div>
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            save.mutate(undefined, { onError: (err) => setError(err.message) });
          }}
        >
          <Field label="Score (0 to 100, optional)" htmlFor="rv-score">
            <Input id="rv-score" inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value)} className="max-w-32" />
          </Field>
          <Field label="Comment for the student" htmlFor="rv-comment">
            <Textarea id="rv-comment" value={comment} maxLength={2000} onChange={(e) => setComment(e.target.value)} />
          </Field>
          <FormError message={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Close</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save review"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
