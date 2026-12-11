import { useState, type FormEvent } from "react";
import { useSuspenseQueries } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAct } from "@/hooks/use-act";
import { firstIssue, newAccountSchema, updateAccountSchema } from "@/lib/account-schemas";
import { supabase } from "@/integrations/supabase/client";
import { batchStudentsQ, batchesQ, ok, profilesQ, rolesQ, type Profile } from "@/lib/queries";
import { createAccount, deleteAccount, updateAccount } from "@/lib/users.functions";
import { Confirm, Empty, Field, FormError, NativeSelect, PageHeader, TableWrap } from "./bits";

type Kind = "student" | "trainer";

interface FormState {
  id: string | null;
  full_name: string;
  email: string;
  phone: string;
  password: string;
  batch_id: string;
}

const EMPTY: FormState = { id: null, full_name: "", email: "", phone: "", password: "", batch_id: "" };

export function PeoplePage({ kind }: { kind: Kind }) {
  const label = kind === "student" ? "student" : "trainer";
  const [profiles, roles, batches, members] = useSuspenseQueries({
    queries: [profilesQ, rolesQ, batchesQ, batchStudentsQ],
  });
  const create = useServerFn(createAccount);
  const update = useServerFn(updateAccount);
  const remove = useServerFn(deleteAccount);
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const ids = new Set(roles.data.filter((r) => r.role === kind).map((r) => r.user_id));
  const people = profiles.data
    .filter((p) => ids.has(p.id))
    .filter((p) => `${p.full_name} ${p.email}`.toLowerCase().includes(search.trim().toLowerCase()));

  const batchOf = (p: Profile) => {
    if (kind === "student") {
      const m = members.data.find((x) => x.student_id === p.id);
      return batches.data.find((b) => b.id === m?.batch_id)?.name ?? "—";
    }
    return batches.data.filter((b) => b.trainer_id === p.id).map((b) => b.name).join(", ") || "—";
  };

  const save = useAct(
    async (f: FormState) => {
      let id = f.id;
      if (id) {
        const parsed = updateAccountSchema.safeParse({
          id,
          full_name: f.full_name,
          phone: f.phone,
          ...(f.password ? { password: f.password } : {}),
        });
        if (!parsed.success) throw new Error(firstIssue(parsed.error));
        const res = await update({ data: parsed.data });
        if (!res.ok) throw new Error(res.error);
      } else {
        const parsed = newAccountSchema.safeParse({
          full_name: f.full_name,
          email: f.email,
          phone: f.phone,
          password: f.password,
          role: kind,
        });
        if (!parsed.success) throw new Error(firstIssue(parsed.error));
        const res = await create({ data: parsed.data });
        if (!res.ok) throw new Error(res.error);
        id = res.id;
      }
      if (kind === "student") {
        if (f.batch_id) {
          ok(await supabase.from("batch_students").upsert({ student_id: id, batch_id: f.batch_id }).select());
        } else {
          ok(await supabase.from("batch_students").delete().eq("student_id", id).select());
        }
      }
    },
    { success: `The ${label} was saved.`, onDone: () => setForm(null) },
  );

  const del = useAct(
    async (id: string) => {
      const res = await remove({ data: { id } });
      if (!res.ok) throw new Error(res.error);
    },
    { success: `The ${label} was removed.` },
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setError(null);
    save.mutate(form, { onError: (err) => setError(err.message) });
  }

  return (
    <>
      <PageHeader
        title={kind === "student" ? "Students" : "Trainers"}
        description={`Add, view, update and remove ${label} accounts.`}
        actions={
          <Button onClick={() => { setError(null); setForm(EMPTY); }}>
            <Plus className="size-4" /> Add {label}
          </Button>
        }
      />
      <Input
        aria-label={`Search ${label}s`}
        placeholder="Search by name or email"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-4 max-w-sm bg-card"
      />
      {people.length === 0 ? (
        <Empty>No {label}s found.</Empty>
      ) : (
        <TableWrap>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>{kind === "student" ? "Batch" : "Batches"}</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.full_name}</TableCell>
                  <TableCell>{p.email}</TableCell>
                  <TableCell>{p.phone || "—"}</TableCell>
                  <TableCell>{batchOf(p)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${p.full_name}`}
                      onClick={() => {
                        setError(null);
                        setForm({
                          id: p.id,
                          full_name: p.full_name,
                          email: p.email,
                          phone: p.phone ?? "",
                          password: "",
                          batch_id: members.data.find((m) => m.student_id === p.id)?.batch_id ?? "",
                        });
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Confirm
                      title={`Remove ${p.full_name}?`}
                      description={`This deletes the ${label}'s account and all of their records. It cannot be undone.`}
                      actionLabel="Remove"
                      onConfirm={() => del.mutate(p.id)}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label={`Remove ${p.full_name}`}>
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrap>
      )}

      <Dialog open={form !== null} onOpenChange={(o) => { if (!o) setForm(null); }}>
        <DialogContent>
          {form ? (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <DialogHeader>
                <DialogTitle>{form.id ? `Edit ${label}` : `Add ${label}`}</DialogTitle>
                <DialogDescription>
                  {form.id
                    ? "Update the details. Leave the password empty to keep the current one."
                    : `The ${label} signs in with this email and password.`}
                </DialogDescription>
              </DialogHeader>
              <Field label="Full name" htmlFor="p-name">
                <Input id="p-name" value={form.full_name} maxLength={100} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </Field>
              <Field label="Email" htmlFor="p-email">
                <Input id="p-email" type="email" value={form.email} maxLength={255} disabled={form.id !== null} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Field>
              <Field label="Phone (optional)" htmlFor="p-phone">
                <Input id="p-phone" value={form.phone} maxLength={30} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Field>
              <Field label={form.id ? "New password (optional)" : "Password"} htmlFor="p-pass" hint="At least 8 characters.">
                <Input id="p-pass" type="password" autoComplete="new-password" value={form.password} maxLength={72} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </Field>
              {kind === "student" ? (
                <Field label="Batch" htmlFor="p-batch">
                  <NativeSelect id="p-batch" value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })}>
                    <option value="">Not assigned</option>
                    {batches.data.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </NativeSelect>
                </Field>
              ) : null}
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
