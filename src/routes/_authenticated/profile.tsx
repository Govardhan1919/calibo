import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQueries } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError, PageHeader, Panel } from "@/components/academy/bits";
import { useAct } from "@/hooks/use-act";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { firstIssue, passwordSchema } from "@/lib/account-schemas";
import { niceDate } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import { batchesQ, nameMap, profilesQ } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => pageHead("My profile", "Your Calibo AI Academy profile."),
  component: ProfilePage,
});

function ProfilePage() {
  const me = useMe();
  const [batches, profiles] = useSuspenseQueries({ queries: [batchesQ, profilesQ] });
  const names = nameMap(profiles.data);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState<string | null>(null);

  const change = useAct(
    async () => {
      if (!current) throw new Error("Enter your current password.");
      const parsed = passwordSchema.safeParse(next);
      if (!parsed.success) throw new Error(firstIssue(parsed.error));
      // Confirm the current password before changing it.
      const check = await supabase.auth.signInWithPassword({ email: me.email, password: current });
      if (check.error) throw new Error("Your current password is not correct.");
      const { error: e } = await supabase.auth.updateUser({ password: parsed.data, current_password: current });
      if (e) throw new Error(/different/i.test(e.message) ? "Choose a password different from the current one." : "The password could not be changed. Try a stronger one.");
    },
    { success: "Your password was changed.", onDone: () => { setCurrent(""); setNext(""); } },
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    change.mutate(undefined, { onError: (err) => setError(err.message) });
  }

  const rows: Array<[string, string]> = [
    ["Full name", me.full_name],
    ["Email", me.email],
    ["Phone", me.phone || "—"],
    ["Role", me.role.charAt(0).toUpperCase() + me.role.slice(1)],
    ["Member since", niceDate(me.created_at)],
  ];
  if (me.role === "student") {
    const b = batches.data[0];
    rows.push(["Batch", b?.name ?? "Not assigned"]);
    rows.push(["Trainer", (b?.trainer_id && names.get(b.trainer_id)?.full_name) || "Not assigned"]);
  }
  if (me.role === "trainer") rows.push(["Assigned batches", batches.data.map((b) => b.name).join(", ") || "None"]);

  return (
    <>
      <PageHeader title="My profile" description="Your details are managed by the academy administrator." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Profile">
          <dl className="divide-y text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 py-2.5">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-medium break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel title="Change password">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Current password" htmlFor="pw-current">
              <Input id="pw-current" type="password" autoComplete="current-password" value={current} maxLength={72} onChange={(e) => setCurrent(e.target.value)} />
            </Field>
            <Field label="New password" htmlFor="pw-new" hint="At least 8 characters.">
              <Input id="pw-new" type="password" autoComplete="new-password" value={next} maxLength={72} onChange={(e) => setNext(e.target.value)} />
            </Field>
            <FormError message={error} />
            <Button type="submit" disabled={change.isPending}>{change.isPending ? "Saving…" : "Change password"}</Button>
          </form>
        </Panel>
      </div>
    </>
  );
}
