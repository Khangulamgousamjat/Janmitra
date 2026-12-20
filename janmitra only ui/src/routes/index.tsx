import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Check, Mic, Sparkles } from "lucide-react";

const description =
  "Design preview of JanMitra, a voice-first public grievance portal in English, Hindi and Marathi.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JanMitra — Public Grievance Portal (design preview)" },
      { name: "description", content: description },
      { property: "og:title", content: "JanMitra — Public Grievance Portal (design preview)" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const btn = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors ${focus}`;
const btnPrimary = `${btn} bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-active`;
const btnBrand = `${btn} bg-brand text-brand-foreground hover:bg-brand/85`;
const btnOutline = `${btn} border border-foreground/20 bg-card text-foreground hover:border-foreground/50`;
const btnQuiet = `${btn} bg-secondary text-foreground hover:bg-border`;

const pill =
  "inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground";

const card = "rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-7";

const waveHeights = [
  30, 55, 80, 45, 95, 60, 35, 75, 100, 50, 70, 40, 90, 55, 30, 65, 85, 45, 100, 60, 35, 75, 50, 90,
  40, 65, 30, 55,
];

const howItWorks = [
  {
    title: "Speak or type",
    text: "Describe the problem in your own words. No forms, no department names to learn.",
  },
  {
    title: "Check and confirm",
    text: "See exactly what we understood and correct anything before it is sent.",
  },
  {
    title: "Track until resolved",
    text: "Follow each step with your complaint number and the promised date.",
  },
];

const steps = [
  { label: "Submitted", note: "8 Dec", state: "done" },
  { label: "Assigned", note: "9 Dec", state: "done" },
  { label: "In progress", note: "Today", state: "current" },
  { label: "Resolved", note: "Due 12 Dec", state: "todo" },
] as const;

const languages = [
  { glyph: "A", name: "English" },
  { glyph: "अ", name: "हिंदी" },
  { glyph: "ळ", name: "मराठी" },
];

/** Round arrow badge that sits inside the main buttons. */
function ArrowBadge() {
  return (
    <span
      aria-hidden="true"
      className="-mr-3.5 flex size-8 items-center justify-center rounded-full bg-brand text-brand-foreground"
    >
      <ArrowRight className="size-4" />
    </span>
  );
}

function Logo() {
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary"
    >
      <svg viewBox="0 0 64 64" className="size-7 text-primary-foreground">
        <circle cx="32" cy="32" r="9" className="fill-brand" />
        <path
          d="M16 22a19 19 0 0 0 0 20M48 22a19 19 0 0 1 0 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

/** Faint 24-spoke wheel used as the page's background motif. */
function Wheel({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="0.6"
    >
      <circle cx="100" cy="100" r="98" />
      <circle cx="100" cy="100" r="84" />
      <circle cx="100" cy="100" r="16" />
      {Array.from({ length: 24 }, (_, i) => (
        <line key={i} x1="100" y1="84" x2="100" y2="16" transform={`rotate(${i * 15} 100 100)`} />
      ))}
    </svg>
  );
}

function Eyebrow({ children }: { children: string }) {
  return (
    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
      <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
      {children}
    </p>
  );
}

function Index() {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-background text-foreground">
      <Wheel className="pointer-events-none absolute -right-56 hidden md:block -top-40 size-[46rem] text-foreground/10" />

      {/* Government line */}
      <div className="relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 pt-3 sm:px-6">
        <p className="truncate text-xs font-medium text-muted-foreground">
          भारत सरकार <span aria-hidden="true">·</span> Government of India
        </p>
        <div
          role="group"
          aria-label="Language"
          className="flex shrink-0 items-center rounded-full border border-border bg-card p-0.5 text-xs font-semibold"
        >
          <button
            type="button"
            aria-pressed="true"
            className={`rounded-full bg-primary px-3 py-1 text-primary-foreground ${focus}`}
          >
            English
          </button>
          <button
            type="button"
            aria-pressed="false"
            className={`rounded-full px-3 py-1 text-muted-foreground hover:text-foreground ${focus}`}
          >
            हिंदी
          </button>
          <button
            type="button"
            aria-pressed="false"
            className={`rounded-full px-3 py-1 text-muted-foreground hover:text-foreground ${focus}`}
          >
            मराठी
          </button>
        </div>
      </div>

      {/* Floating header */}
      <header className="sticky top-3 z-20 mx-auto mt-3 max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-full border border-border bg-card/85 py-2 pl-2 pr-2 shadow-soft backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-3">
            <Logo />
            <div className="min-w-0">
              <p className="font-display truncate text-lg font-semibold leading-tight tracking-tight">
                JanMitra
              </p>
              <p className="truncate text-xs text-muted-foreground">Public Grievance Portal</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <nav aria-label="Main" className="mr-1 hidden items-center md:flex">
              {["File a complaint", "Track status", "Help"].map((item, i) => (
                <a
                  key={item}
                  href="#top"
                  aria-current={i === 0 ? "page" : undefined}
                  className={`rounded-full px-3.5 py-2 text-sm font-medium ${focus} ${
                    i === 0
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item}
                </a>
              ))}
            </nav>
            <button type="button" className={`${btnPrimary} min-h-10 px-5`}>
              Sign in
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative mx-auto max-w-6xl px-4 sm:px-6">
        {/* Hero */}
        <section className="grid items-center gap-10 py-14 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:py-20">
          <div className="min-w-0">
            <Eyebrow>Speak · Type · Track</Eyebrow>
            <h1 className="font-display mt-5 text-5xl font-semibold leading-[1.02] tracking-tight lg:text-7xl">
              Say it once.
              <br />
              We take it to the{" "}
              <span className="relative isolate whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-[0.08em] -z-10 h-[0.32em] rounded-full bg-brand"
                />
                right office.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Tell us the problem in your own language. You get a complaint number and a date by
              which it must be resolved.
            </p>

            <form
              className="mt-8 grid max-w-xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-full border border-border bg-card p-1.5 pl-5 shadow-soft focus-within:border-foreground/40"
              onSubmit={(e) => e.preventDefault()}
            >
              <label htmlFor="complaint" className="sr-only">
                Type your complaint
              </label>
              <input
                id="complaint"
                type="text"
                placeholder="Or type your complaint here…"
                className="min-w-0 bg-transparent text-base placeholder:text-muted-foreground focus:outline-hidden"
              />
              <button type="submit" className={btnPrimary}>
                Continue <ArrowBadge />
              </button>
            </form>

            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-muted-foreground">
              {["3 languages", "No forms to fill", "A promised date"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check className="size-4 text-foreground" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Voice card */}
          <div className="min-w-0 rounded-[2rem] bg-ink p-6 text-ink-foreground shadow-soft sm:p-7">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <p className="flex items-center gap-2 text-sm font-medium">
                <span aria-hidden="true" className="relative flex size-2.5">
                  <span className="animate-ripple absolute inset-0 rounded-full bg-brand" />
                  <span className="relative size-2.5 rounded-full bg-brand" />
                </span>
                Listening
              </p>
              <span className="rounded-full border border-ink-foreground/25 px-3 py-1 text-xs font-semibold">
                हिंदी
              </span>
            </div>

            <div aria-hidden="true" className="mt-7 flex h-16 items-center gap-1">
              {waveHeights.map((h, i) => (
                <span
                  key={i}
                  className={`animate-wave w-full rounded-full ${i % 4 === 0 ? "bg-brand" : "bg-ink-foreground/70"}`}
                  style={{ height: `${h}%`, animationDelay: `${(i % 7) * -0.18}s` }}
                />
              ))}
            </div>

            <p lang="hi" className="mt-7 text-2xl font-medium leading-snug">
              “हमारे इलाके में तीन दिन से पानी नहीं आ रहा है।”
            </p>

            <div className="mt-6 border-t border-ink-foreground/15 pt-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
                We understood · Sample
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {["Water supply", "Kothrud, Pune", "3 days"].map((c) => (
                  <span
                    key={c}
                    className="rounded-full bg-ink-foreground/10 px-3 py-1.5 text-sm font-medium"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-8 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-7 pl-2">
              <span className="relative flex size-16 shrink-0">
                <span
                  aria-hidden="true"
                  className="animate-ripple absolute inset-0 rounded-full bg-brand"
                />
                <button
                  type="button"
                  aria-label="Speak your complaint"
                  className="relative flex size-16 items-center justify-center rounded-full bg-brand text-brand-foreground hover:bg-brand/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-foreground"
                >
                  <Mic className="size-6" aria-hidden="true" />
                </button>
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold">Tap and speak</p>
                <p className="truncate text-sm text-ink-muted">
                  We write it down for you to check
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="py-10">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="font-display mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
            Three steps, from problem to resolution.
          </h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {howItWorks.map((s, i) => (
              <li key={s.title} className={`${card} relative overflow-hidden`}>
                <span
                  aria-hidden="true"
                  className="font-display absolute right-4 -top-4 text-[8rem] font-bold leading-none tracking-tighter text-foreground/6"
                >
                  {i + 1}
                </span>
                <span className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-semibold tabular-nums text-primary-foreground">
                  {i + 1}
                </span>
                <h3 className="font-display mt-10 text-xl font-semibold tracking-tight">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Citizen: tracking */}
        <section className="py-10">
          <Eyebrow>Citizen view</Eyebrow>
          <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Always know where your complaint stands.
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className={`${card} flex flex-col justify-between md:col-span-2`}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tabular-nums text-muted-foreground">
                    GRV-2026-004512 · Sample
                  </p>
                  <p className="font-display mt-1.5 truncate text-2xl font-semibold tracking-tight">
                    No water supply — Kothrud
                  </p>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    Water Supply Department
                  </p>
                </div>
                <span className={`${pill} shrink-0`}>
                  <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
                  In progress
                </span>
              </div>

              <ol className="mt-9 grid grid-cols-4">
                {steps.map((s, i) => (
                  <li key={s.label} className="relative">
                    {i > 0 && (
                      <span
                        aria-hidden="true"
                        className={`absolute right-1/2 top-3.5 h-1 w-full rounded-full ${s.state === "todo" ? "bg-border" : "bg-primary"}`}
                      />
                    )}
                    <span
                      className={`relative mx-auto flex size-8 items-center justify-center rounded-full ${
                        s.state === "done"
                          ? "bg-primary text-primary-foreground"
                          : s.state === "current"
                            ? "bg-brand text-brand-foreground ring-4 ring-brand/25"
                            : "bg-card ring-1 ring-input"
                      }`}
                    >
                      {s.state === "done" && <Check className="size-4" aria-hidden="true" />}
                      {s.state === "current" && (
                        <span className="size-2.5 rounded-full bg-brand-foreground" />
                      )}
                    </span>
                    <span
                      className={`mt-3 block text-center text-sm ${s.state === "todo" ? "text-muted-foreground" : "font-semibold"}`}
                    >
                      {s.label}
                    </span>
                    <span className="block text-center text-xs text-muted-foreground">
                      {s.note}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Promise */}
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 rounded-3xl bg-ink p-6 text-ink-foreground shadow-soft sm:p-7 md:grid-cols-1 md:justify-items-center md:text-center">
              <div className="relative size-28 shrink-0 md:size-36">
                <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full -rotate-90">
                  <circle cx="60" cy="60" r="52" fill="none" strokeWidth="9" className="stroke-ink-foreground/15" />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray="163.4 326.7"
                    className="stroke-brand"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-4xl font-semibold leading-none tabular-nums md:text-5xl">
                    2
                  </span>
                  <span className="mt-1 text-xs font-medium text-ink-muted">days left</span>
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
                  Our promise
                </p>
                <p className="font-display mt-1.5 text-xl font-semibold tracking-tight">
                  Resolve by 12 Dec 2026
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  If the date passes, it moves to a senior officer.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Officer */}
        <section className="py-10">
          <Eyebrow>Officer view</Eyebrow>
          <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            The record is official. AI only suggests.
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {/* Languages */}
            <div className="flex flex-col justify-between gap-8 rounded-3xl bg-brand p-6 text-brand-foreground shadow-soft sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-widest">One portal</p>
              <div className="grid grid-cols-3 gap-2">
                {languages.map((l) => (
                  <div key={l.name} className="min-w-0">
                    <p aria-hidden="true" className="font-display text-6xl font-semibold leading-none">
                      {l.glyph}
                    </p>
                    <p className="mt-3 truncate text-sm font-semibold">{l.name}</p>
                  </div>
                ))}
              </div>
              <p className="text-sm font-medium">
                Citizens and officers each read the same complaint in their own language.
              </p>
            </div>

            <div className={`${card} md:col-span-2`}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="min-w-0">
                  <p className="font-display truncate text-xl font-semibold tracking-tight">
                    No water supply — Kothrud
                  </p>
                  <p className="truncate text-xs tabular-nums text-muted-foreground">
                    GRV-2026-004512 · Sample · Received 8 Dec 2026
                  </p>
                </div>
                <span className={`${pill} shrink-0`}>
                  <span className="size-2 rounded-full bg-warning" aria-hidden="true" />
                  Under review
                </span>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-secondary p-5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Official record
                  </p>
                  <dl className="mt-4 space-y-2.5 text-sm">
                    {[
                      ["Department", "Water Supply"],
                      ["Locality", "Kothrud, Pune"],
                      ["Resolve by", "12 Dec 2026"],
                    ].map(([k, v]) => (
                      <div key={k} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="font-semibold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="rounded-2xl border-2 border-dashed border-brand p-5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    <Sparkles className="size-3.5 text-foreground" aria-hidden="true" />
                    AI suggestion
                  </p>
                  <p className="mt-4 text-sm font-semibold">Possible duplicate of 4 complaints</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Same locality and topic in the last 48 hours. Nothing changes until an officer
                    approves.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-2.5">
                <button type="button" className={btnPrimary}>
                  Approve and assign <ArrowBadge />
                </button>
                <button type="button" className={btnOutline}>
                  Send back for review
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Buttons and labels */}
        <section className="py-10">
          <Eyebrow>Design elements</Eyebrow>
          <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Buttons and status labels.
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className={card}>
              <p className="text-sm font-semibold">Buttons</p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button type="button" className={btnPrimary}>
                  Submit complaint <ArrowBadge />
                </button>
                <button type="button" className={btnBrand}>
                  <Mic className="size-4" aria-hidden="true" /> Speak
                </button>
                <button type="button" className={btnOutline}>
                  Save draft
                </button>
                <button type="button" className={btnQuiet}>
                  Edit details
                </button>
                <button
                  type="button"
                  className={`${btn} px-3 underline underline-offset-4 hover:no-underline`}
                >
                  Track status <ArrowUpRight className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`${btn} border border-destructive/40 bg-card text-destructive hover:border-destructive`}
                >
                  Dispute resolution
                </button>
                <button
                  type="button"
                  disabled
                  className={`${btn} cursor-not-allowed bg-muted text-muted-foreground/70`}
                >
                  Disabled
                </button>
              </div>
            </div>
            <div className={card}>
              <p className="text-sm font-semibold">Status labels</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className={pill}>
                  <span className="size-2 rounded-full ring-1 ring-muted-foreground" aria-hidden="true" />
                  Submitted
                </span>
                <span className={pill}>
                  <span className="size-2 rounded-full bg-warning" aria-hidden="true" />
                  Under review
                </span>
                <span className={pill}>
                  <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
                  In progress
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                  <Check className="size-3.5" aria-hidden="true" />
                  Resolved
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-destructive/40 bg-card px-3 py-1.5 text-xs font-semibold text-destructive">
                  <span className="size-2 rounded-full bg-destructive" aria-hidden="true" />
                  Overdue
                </span>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                Soft cream, ginger cream and almond surfaces, with maroon actions.
                Green marks resolved complaints; amber marks review status; red marks overdue or disputed complaints.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative mx-auto mt-10 max-w-6xl px-4 pb-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-ink px-6 py-5 text-sm text-ink-foreground">
          <p className="font-display font-semibold tracking-tight">
            JanMitra <span className="font-normal text-ink-muted">· Public Grievance Portal</span>
          </p>
          <p className="text-ink-muted">Accessibility · Privacy · Help</p>
        </div>
      </footer>
    </div>
  );
}
