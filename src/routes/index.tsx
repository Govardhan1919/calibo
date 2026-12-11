import { Link, createFileRoute } from "@tanstack/react-router";
import {
  Boxes,
  BrainCircuit,
  CalendarCheck,
  CalendarDays,
  Code2,
  FlaskConical,
  Lightbulb,
  MessageSquare,
  Plane,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/academy/logo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Calibo AI Academy | Building enterprise-ready AI practitioners" },
      {
        name: "description",
        content:
          "Calibo AI Academy prepares engineering students to solve real business problems and build end-to-end AI solutions. Sign in to the training and academy management platform.",
      },
      { property: "og:title", content: "Calibo AI Academy | Building enterprise-ready AI practitioners" },
      {
        property: "og:description",
        content:
          "An industry-integrated AI talent initiative, with one platform for attendance, batches, sessions, leave, feedback, stock and coding.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STATS = [
  { value: "50+", label: "higher education institutions in Vizag, Vijayawada and Guntur" },
  { value: "50,000", label: "students to be trained in AI in the statewide initiative with APSCHE" },
  { value: "350+", label: "contact hours in every program" },
  { value: "50", label: "seats per batch" },
];

const ENGINES: Array<{ icon: LucideIcon; title: string; text: string; points: string[] }> = [
  {
    icon: BrainCircuit,
    title: "Industry-anchored Data and AI curriculum",
    text: "AI, ML, GenAI, RAG, agents and deployment.",
    points: [
      "Industry-aligned AI skills",
      "End-to-end solution building",
      "Exposure to enterprise AI workflows",
      "Portfolio-ready projects",
    ],
  },
  {
    icon: Lightbulb,
    title: "Calibo Business Innovation Methodology",
    text: "Start from the business problem, not the model.",
    points: [
      "Business problem framing",
      "Use-case discovery and prioritization",
      "Outcome-led solution design",
      "Business value and KPI alignment",
    ],
  },
  {
    icon: FlaskConical,
    title: "Calibo Business Innovation Sandbox",
    text: "Governed, hands-on experimentation.",
    points: [
      "Real-world use-case development",
      "Build, test and validate workflows",
      "Reusable project assets",
    ],
  },
];

const PROGRAMS = [
  {
    who: "3rd year engineering",
    length: "8 months",
    hours: "350+ contact hours",
    mode: "In person, on campus",
    outcome: "Business Innovation Methodology practitioner certification and an enterprise internship / PPO pathway",
  },
  {
    who: "4th year engineering",
    length: "6 months",
    hours: "350+ contact hours",
    mode: "In person, on campus",
    outcome: "Certification and a placement-ready AI portfolio",
  },
  {
    who: "Recent graduates",
    length: "6 months",
    hours: "400+ contact hours",
    mode: "Off-campus immersive, with the sandbox",
    outcome: "Certification and a direct enterprise placement pathway",
  },
];

const PHASES = ["Launchpad", "Intelligence Stack", "Production Pulse", "Capstone Forge"];
const ROLES = ["AI / ML Engineer", "Generative AI Engineer", "Agentic AI Engineer", "Data & AI Engineer"];

const MODULES = [
  { icon: CalendarCheck, title: "Attendance", text: "Daily marking with weekly and monthly reports." },
  { icon: CalendarDays, title: "Sessions", text: "Plan topics per batch and track what is completed." },
  { icon: Code2, title: "Coding platform", text: "Write, run and submit programs for trainer review." },
  { icon: Plane, title: "Leave", text: "Apply, approve or reject, and follow the status." },
  { icon: MessageSquare, title: "Feedback", text: "Ratings and comments between students and trainers." },
  { icon: Boxes, title: "Stock register", text: "Equipment received, issued and available." },
];

function Index() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="bg-sidebar text-sidebar-foreground">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <Logo onDark />
          <nav aria-label="Page" className="flex items-center gap-1 text-sm">
            <a href="#programs" className="hidden rounded-lg px-3 py-2 text-sidebar-foreground/80 hover:text-sidebar-foreground sm:inline">
              Programs
            </a>
            <a href="#platform" className="hidden rounded-lg px-3 py-2 text-sidebar-foreground/80 hover:text-sidebar-foreground sm:inline">
              Platform
            </a>
            <Link
              to="/auth"
              className="ml-2 rounded-lg bg-highlight px-4 py-2 font-semibold text-highlight-foreground transition-opacity hover:opacity-90"
            >
              Sign in
            </Link>
          </nav>
        </header>
        <section className="mx-auto max-w-6xl px-4 pt-10 pb-16 sm:px-6 sm:pt-16 sm:pb-24">
          <p className="text-sm font-semibold tracking-widest text-highlight uppercase">Build AI-ready talent</p>
          <h1 className="mt-4 max-w-3xl text-4xl leading-tight font-bold sm:text-6xl">
            Building enterprise-ready AI practitioners.
          </h1>
          <p className="mt-5 max-w-2xl text-base text-sidebar-foreground/80 sm:text-lg">
            Calibo AI Academy is an industry-integrated talent initiative that prepares engineering
            students to solve real business problems, build end-to-end AI solutions, and meet the
            practical requirements of enterprises and GCCs.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/auth"
              className="inline-flex rounded-lg bg-highlight px-6 py-3 text-base font-semibold text-highlight-foreground transition-opacity hover:opacity-90"
            >
              Sign in to your dashboard
            </Link>
            <a
              href="https://www.calibo.com/ai-academy"
              target="_blank"
              rel="noreferrer"
              className="inline-flex rounded-lg border border-sidebar-border px-6 py-3 text-base font-semibold hover:bg-sidebar-accent"
            >
              Visit calibo.com/ai-academy
            </a>
          </div>
          <dl className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label} className="rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-5">
                <dt className="sr-only">{s.label}</dt>
                <dd>
                  <span className="font-display text-4xl font-bold text-highlight">{s.value}</span>
                  <span className="mt-1 block text-sm text-sidebar-foreground/80">{s.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <main>
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center">
            <div>
              <p className="text-sm font-semibold tracking-widest text-primary uppercase">Partnership</p>
              <h2 className="mt-3 text-3xl font-bold sm:text-4xl">With the Government of Andhra Pradesh</h2>
            </div>
            <p className="text-base text-muted-foreground sm:text-lg">
              Under an MoU with APSSDC, Calibo AI Academy delivers AI practitioner programs across
              50+ higher education institutions in Vizag, Vijayawada and Guntur, as part of a
              statewide initiative with APSCHE to train 50,000 students in AI. Programs are delivered
              by industry experts and certified master trainers, with Saturday Master Classes.
            </p>
          </div>
        </section>

        <section className="bg-secondary">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <p className="text-sm font-semibold tracking-widest text-primary uppercase">How it works</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Three capability engines</h2>
            <ul className="mt-8 grid gap-5 lg:grid-cols-3">
              {ENGINES.map((e, i) => (
                <li key={e.title} className="rounded-2xl border bg-card p-6 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                      <e.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-3xl font-bold text-border">0{i + 1}</span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{e.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{e.text}</p>
                  <ul className="mt-4 space-y-2 text-sm">
                    {e.points.map((p) => (
                      <li key={p} className="flex gap-2">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="programs" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-sm font-semibold tracking-widest text-primary uppercase">Programs</p>
          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">A program for each stage</h2>
          <ul className="mt-8 grid gap-5 lg:grid-cols-3">
            {PROGRAMS.map((p) => (
              <li key={p.who} className="flex flex-col rounded-2xl border bg-card p-6 shadow-xs">
                <h3 className="text-xl font-semibold">{p.who}</h3>
                <p className="mt-3 font-display text-3xl font-bold text-primary">{p.length}</p>
                <p className="text-sm text-muted-foreground">
                  {p.hours} · {p.mode}
                </p>
                <p className="mt-4 border-t pt-4 text-sm">
                  <span className="font-semibold">Outcome: </span>
                  {p.outcome}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            <div>
              <h3 className="text-xl font-semibold">A four-phase curriculum</h3>
              <ol className="mt-4 grid grid-cols-2 gap-3">
                {PHASES.map((ph, i) => (
                  <li key={ph} className="rounded-xl bg-secondary p-4">
                    <span className="text-xs font-semibold text-primary">Phase {i + 1}</span>
                    <p className="mt-1 font-semibold">{ph}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-sm text-muted-foreground">
                With 50+ real-world AI use cases across banking, healthcare, manufacturing, retail and more.
              </p>
            </div>
            <div>
              <h3 className="text-xl font-semibold">Career roles</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {ROLES.map((r) => (
                  <li key={r} className="rounded-full border border-primary/30 bg-card px-4 py-2 text-sm font-medium text-primary">
                    {r}
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-2xl bg-primary p-6 text-primary-foreground">
                <h3 className="text-lg font-semibold">Results so far</h3>
                <p className="mt-2 text-sm opacity-90">
                  20 students from Cohort 2025-26 received offer letters. At Dhanekula Institute, 16
                  students were placed with ₹10 lakh annual packages and 4 joined paid internships at
                  ₹25,000 a month.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="platform" className="scroll-mt-6 bg-secondary">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <p className="text-sm font-semibold tracking-widest text-primary uppercase">The academy platform</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Run the whole academy from one place</h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Admins, trainers and students each get their own dashboard.
            </p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {MODULES.map((m) => (
                <li key={m.title} className="rounded-xl border bg-card p-5 shadow-xs">
                  <m.icon className="size-6 text-primary" aria-hidden="true" />
                  <h3 className="mt-3 text-lg font-semibold">{m.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{m.text}</p>
                </li>
              ))}
            </ul>
            <Link
              to="/auth"
              className="mt-8 inline-flex rounded-lg bg-primary px-6 py-3 text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Sign in
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <Logo onDark />
            <p className="mt-3 text-sm text-sidebar-foreground/70">Founder &amp; Executive Chairman: Raj Vattikuti</p>
          </div>
          <div className="text-sm">
            <p className="font-semibold">Contact</p>
            <a href="mailto:info@calibo.com" className="mt-1 block text-sidebar-foreground/80 underline">
              info@calibo.com
            </a>
            <a href="https://www.calibo.com/ai-academy" target="_blank" rel="noreferrer" className="block text-sidebar-foreground/80 underline">
              calibo.com/ai-academy
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
