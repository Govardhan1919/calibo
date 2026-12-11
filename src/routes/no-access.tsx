import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/academy/logo";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/no-access")({
  head: () => ({
    meta: [
      { title: "No access yet | Calibo AI Academy" },
      { name: "description", content: "Your account has not been given a role yet." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "No access yet | Calibo AI Academy" },
      { property: "og:description", content: "Your account has not been given a role yet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NoAccess,
});

function NoAccess() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md rounded-2xl border bg-card p-8 text-center shadow-xs">
        <Logo className="justify-center" />
        <h1 className="mt-6 text-xl font-semibold">Your account has no role yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ask the academy administrator to add you as a student or trainer, then sign in again.
        </p>
        <Button
          className="mt-6"
          onClick={async () => {
            queryClient.clear();
            await supabase.auth.signOut();
            await navigate({ to: "/auth", replace: true });
          }}
        >
          Sign out
        </Button>
      </div>
    </main>
  );
}
