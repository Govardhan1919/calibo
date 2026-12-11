import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/academy/bits";
import { Logo } from "@/components/academy/logo";
import { supabase } from "@/integrations/supabase/client";
import { emailSchema, firstAdminSchema, firstIssue } from "@/lib/account-schemas";
import { friendlyError } from "@/lib/format";
import { setupFirstAdmin } from "@/lib/users.functions";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in | Calibo AI Academy" },
      { name: "description", content: "Sign in to your Calibo AI Academy admin, trainer or student dashboard." },
      { property: "og:title", content: "Sign in | Calibo AI Academy" },
      { property: "og:description", content: "Sign in to your Calibo AI Academy dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(72, "Password is too long"),
});

function AuthPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createAdmin = useServerFn(setupFirstAdmin);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The first visit, before any administrator exists, shows a one-time setup form instead.
  const adminExists = useQuery({
    queryKey: ["admin-exists"],
    queryFn: async () => {
      const { data, error: e } = await supabase.rpc("admin_exists");
      if (e) throw new Error(e.message);
      return data;
    },
  });
  const setup = adminExists.data === false;

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function signIn(creds: { email: string; password: string }) {
    const { error: e } = await supabase.auth.signInWithPassword(creds);
    if (e) {
      setError(
        /invalid login credentials/i.test(e.message)
          ? "The email or password is not correct."
          : friendlyError(e),
      );
      return;
    }
    await navigate({ to: "/dashboard", replace: true });
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (setup) {
        const parsed = firstAdminSchema.safeParse({ full_name: name, email, password });
        if (!parsed.success) return setError(firstIssue(parsed.error));
        const res = await createAdmin({ data: parsed.data });
        if (!res.ok) {
          await queryClient.invalidateQueries({ queryKey: ["admin-exists"] });
          return setError(res.error);
        }
        await queryClient.invalidateQueries({ queryKey: ["admin-exists"] });
        await signIn({ email: parsed.data.email, password: parsed.data.password });
      } else {
        const parsed = signInSchema.safeParse({ email, password });
        if (!parsed.success) return setError(firstIssue(parsed.error));
        await signIn(parsed.data);
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <Link to="/">
          <Logo onDark />
        </Link>
        <div>
          <p className="text-sm font-medium tracking-widest text-highlight uppercase">One platform</p>
          <p className="mt-3 max-w-md font-display text-4xl leading-tight font-semibold">
            Attendance, sessions, leave, feedback and coding in one place.
          </p>
        </div>
        <p className="text-sm text-sidebar-foreground/60">Admin · Trainer · Student</p>
      </div>
      <main className="flex items-center justify-center bg-background px-4 py-10">
        <div className="w-full max-w-sm">
          <Link to="/" className="lg:hidden">
            <Logo />
          </Link>
          <h1 className="mt-6 text-2xl font-semibold lg:mt-0">
            {setup ? "Set up the administrator" : "Sign in"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {setup
              ? "No administrator exists yet. Create the first admin account to get started."
              : "Use the email and password the academy gave you."}
          </p>
          <form onSubmit={(e) => void onSubmit(e)} className="mt-6 space-y-4" noValidate>
            {setup ? (
              <Field label="Full name" htmlFor="name">
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} />
              </Field>
            ) : null}
            <Field label="Email" htmlFor="email">
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={255} />
            </Field>
            <Field label="Password" htmlFor="password" {...(setup ? { hint: "At least 8 characters." } : {})}>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={setup ? "new-password" : "current-password"}
                maxLength={72}
              />
            </Field>
            <FormError message={error} />
            <Button type="submit" className="w-full" disabled={busy || adminExists.isPending}>
              {busy ? "Please wait…" : setup ? "Create admin account" : "Sign in"}
            </Button>
          </form>
          {!setup ? (
            <p className="mt-6 text-xs text-muted-foreground">
              Accounts are created by the academy administrator. Forgot your password? Ask the
              administrator to set a new one.
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
