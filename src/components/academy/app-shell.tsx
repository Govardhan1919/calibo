import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Boxes,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Code2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Plane,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import type { Role } from "@/lib/queries";
import { Logo } from "./logo";

type NavTo =
  | "/dashboard"
  | "/students"
  | "/trainers"
  | "/batches"
  | "/attendance"
  | "/sessions"
  | "/coding"
  | "/feedback"
  | "/leaves"
  | "/stock"
  | "/announcements"
  | "/profile";

interface NavItem {
  to: NavTo;
  label: string;
  icon: LucideIcon;
  roles: Role[];
}

const ALL: Role[] = ["admin", "trainer", "student"];

const NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ALL },
  { to: "/students", label: "Students", icon: GraduationCap, roles: ["admin"] },
  { to: "/trainers", label: "Trainers", icon: Users, roles: ["admin"] },
  { to: "/batches", label: "Batches", icon: ClipboardList, roles: ALL },
  { to: "/attendance", label: "Attendance", icon: CalendarCheck, roles: ALL },
  { to: "/sessions", label: "Sessions", icon: CalendarDays, roles: ALL },
  { to: "/coding", label: "Coding", icon: Code2, roles: ALL },
  { to: "/feedback", label: "Feedback", icon: MessageSquare, roles: ALL },
  { to: "/leaves", label: "Leave", icon: Plane, roles: ALL },
  { to: "/stock", label: "Stock", icon: Boxes, roles: ["admin"] },
  { to: "/announcements", label: "Announcements", icon: Megaphone, roles: ALL },
  { to: "/profile", label: "My profile", icon: UserRound, roles: ALL },
];

function NavList({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.filter((n) => n.roles.includes(role)).map((n) => (
        <Link
          key={n.to}
          to={n.to}
          {...(onNavigate ? { onClick: onNavigate } : {})}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          activeProps={{
            className: "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground",
          }}
        >
          <n.icon className="size-4 shrink-0" aria-hidden="true" />
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

function UserBlock() {
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="border-t border-sidebar-border pt-4">
      <p className="truncate text-sm font-medium text-sidebar-foreground">{me.full_name}</p>
      <p className="truncate text-xs text-sidebar-foreground/60 capitalize">{me.role}</p>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => void signOut()}
        className="mt-3 w-full justify-start gap-2 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      >
        <LogOut className="size-4" aria-hidden="true" />
        Sign out
      </Button>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col gap-6 bg-sidebar p-4 text-sidebar-foreground lg:flex">
        <Logo onDark className="px-1 pt-1" />
        <div className="flex-1 overflow-y-auto">
          <NavList role={me.role} />
        </div>
        <UserBlock />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-sidebar px-4 py-3 text-sidebar-foreground lg:hidden">
        <Logo onDark />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open menu"
              className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex w-72 flex-col gap-6 border-sidebar-border bg-sidebar p-4 text-sidebar-foreground">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <Logo onDark />
            <div className="flex-1 overflow-y-auto">
              <NavList role={me.role} onNavigate={() => setOpen(false)} />
            </div>
            <UserBlock />
          </SheetContent>
        </Sheet>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
