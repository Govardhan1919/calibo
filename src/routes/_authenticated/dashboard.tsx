import { createFileRoute } from "@tanstack/react-router";
import { AdminDashboard, StudentDashboard, TrainerDashboard } from "@/components/academy/dashboards";
import { useMe } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard | Calibo AI Academy" },
      { name: "description", content: "Your Calibo AI Academy dashboard." },
      { property: "og:title", content: "Dashboard | Calibo AI Academy" },
      { property: "og:description", content: "Your Calibo AI Academy dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { role } = useMe();
  if (role === "admin") return <AdminDashboard />;
  if (role === "trainer") return <TrainerDashboard />;
  return <StudentDashboard />;
}
