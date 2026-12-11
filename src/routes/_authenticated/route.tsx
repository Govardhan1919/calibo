import { Suspense } from "react";
import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/academy/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { fetchMe } from "@/lib/queries";

// Client-only gate: the session lives in the browser, so the server cannot check it.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) throw redirect({ to: "/auth" });
    const me = await context.queryClient.fetchQuery({
      queryKey: ["me", user.id],
      queryFn: () => fetchMe(user.id, user.email ?? ""),
      staleTime: 60_000,
    });
    const role = me.role;
    if (!role) throw redirect({ to: "/no-access" });
    return { me: { ...me, role } };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="flex min-h-[40vh] items-center justify-center" role="status">
            <div className="size-8 animate-spin rounded-full border-4 border-muted border-t-primary" />
            <span className="sr-only">Loading</span>
          </div>
        }
      >
        <Outlet />
      </Suspense>
    </AppShell>
  );
}
