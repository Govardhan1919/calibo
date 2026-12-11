import { createFileRoute, redirect } from "@tanstack/react-router";
import { PeoplePage } from "@/components/academy/people-page";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/_authenticated/students")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "admin") throw redirect({ to: "/dashboard" });
  },
  head: () => pageHead("Students", "Manage student accounts at Calibo AI Academy."),
  component: () => <PeoplePage kind="student" />,
});
