import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Confirm, Empty, Field, FormError, PageHeader } from "@/components/academy/bits";
import { useAct } from "@/hooks/use-act";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { firstIssue } from "@/lib/account-schemas";
import { niceDate } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import { announcementsQ, ok } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/announcements")({
  head: () => pageHead("Announcements", "Academy announcements for students and trainers."),
  component: AnnouncementsPage,
});

const schema = z.object({
  title: z.string().trim().min(1, "Enter a title").max(200, "Title must be under 200 characters"),
  body: z.string().trim().min(1, "Write the announcement").max(3000, "The announcement must be under 3000 characters"),
});
type Form = z.infer<typeof schema> & { id: string | null };

function AnnouncementsPage() {
  const me = useMe();
  const isAdmin = me.role === "admin";
  const { data } = useSuspenseQuery(announcementsQ);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = useAct(
    async (f: Form) => {
      const parsed = schema.safeParse(f);
      if (!parsed.success) throw new Error(firstIssue(parsed.error));
      if (f.id) ok(await supabase.from("announcements").update(parsed.data).eq("id", f.id).select());
      else ok(await supabase.from("announcements").insert({ ...parsed.data, created_by: me.id }).select());
    },
    { success: "The announcement was saved.", onDone: () => setForm(null) },
  );
  const del = useAct(async (id: string) => ok(await supabase.from("announcements").delete().eq("id", id).select()), {
    success: "The announcement was deleted.",
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError(null);
    save.mutate(form, { onError: (err) => setError(err.message) });
  }

  return (
    <>
      <PageHeader
        title="Announcements"
        description="News and notices from the academy."
        actions={
          isAdmin ? (
            <Button onClick={() => { setError(null); setForm({ id: null, title: "", body: "" }); }}>
              <Plus className="size-4" /> New announcement
            </Button>
          ) : undefined
        }
      />
      {data.length === 0 ? (
        <Empty>No announcements yet.</Empty>
      ) : (
        <ul className="space-y-3">
          {data.map((n) => (
            <li key={n.id} className="rounded-xl border bg-card p-5 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold">{n.title}</h2>
                  <p className="text-xs text-muted-foreground">{niceDate(n.created_at)}</p>
                </div>
                {isAdmin ? (
                  <div className="flex shrink-0">
                    <Button variant="ghost" size="icon" aria-label={`Edit ${n.title}`} onClick={() => { setError(null); setForm({ id: n.id, title: n.title, body: n.body }); }}>
                      <Pencil className="size-4" />
                    </Button>
                    <Confirm
                      title="Delete this announcement?"
                      description="It will be removed for everyone."
                      onConfirm={() => del.mutate(n.id)}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label={`Delete ${n.title}`}>
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      }
                    />
                  </div>
                ) : null}
              </div>
              <p className="mt-3 text-sm whitespace-pre-line">{n.body}</p>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={form !== null} onOpenChange={(o) => { if (!o) setForm(null); }}>
        <DialogContent>
          {form ? (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <DialogHeader>
                <DialogTitle>{form.id ? "Edit announcement" : "New announcement"}</DialogTitle>
                <DialogDescription>Everyone at the academy can read announcements.</DialogDescription>
              </DialogHeader>
              <Field label="Title" htmlFor="an-title">
                <Input id="an-title" value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              <Field label="Message" htmlFor="an-body">
                <Textarea id="an-body" rows={5} value={form.body} maxLength={3000} onChange={(e) => setForm({ ...form, body: e.target.value })} />
              </Field>
              <FormError message={error} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
                <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Publish"}</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
