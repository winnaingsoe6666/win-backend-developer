import { useEffect, useState } from "react";
import { prefersReducedMotion, scrollToTarget, useScrollProgress } from "./motion";
import { Link } from "@tanstack/react-router";
import { PROJECT_DETAILS, type ProjectDetail } from "@/lib/projects-data";

/* ------------------------------------------------------------------ */
/* Files shown in the explorer. Snippets are illustrative sketches of  */
/* what each project does — not copied production code.               */
/* ------------------------------------------------------------------ */

type FileEntry = {
  file: string;
  ext: string;
  slug: string;
  preview: "ledger" | "load" | "workers" | "metrics";
  lines: string[];
};

const FILES: FileEntry[] = [
  {
    file: "fineract.java",
    ext: "java",
    slug: "mifos-fineract",
    preview: "ledger",
    lines: [
      "// Mifos / Fineract — 3 microfinance institutions in production",
      '@Scheduled(cron = "0 0 1 * * *") // close of business',
      "public void closeOfBusiness() {",
      "  accrueSavingsInterest();",
      "  compoundNonPerformingLoans();",
      "  postLoanLossProvisioning(); // double-entry GL",
      "}",
      "",
      "// release: blue-green, health-checked, auto rollback",
    ],
  },
  {
    file: "jlpt.sql",
    ext: "sql",
    slug: "jlpt-registration",
    preview: "load",
    lines: [
      "-- JLPT national registration · 5,000+ concurrent users",
      "BEGIN;",
      "SELECT seat_id FROM exam_seat",
      "  WHERE venue_id = :venue AND status = 'FREE'",
      "  LIMIT 1 FOR UPDATE; -- row-level lock: no over-booking",
      "UPDATE exam_seat SET status = 'HELD' WHERE seat_id = :seat;",
      "COMMIT;",
      "-- 2C2P payment: idempotent reconciliation + retries",
    ],
  },
  {
    file: "stock-exchange.batch",
    ext: "batch",
    slug: "stock-exchange",
    preview: "metrics",
    lines: [
      "# offshore stock-exchange systems · Japanese clients",
      "nightly:",
      "  - run: trade_reconciliation",
      "  - run: settlement_reporting",
      "  - tune: stored_procedures",
      "team:",
      "  mentored: 11   # incl. 4 junior developers",
      "award: president/productivity-qa-2024",
    ],
  },
  {
    file: "ingestion.ts",
    ext: "ts",
    slug: "data-ingestion-platform",
    preview: "workers",
    lines: [
      "// 3 services: React console · NestJS/BullMQ · Spring Boot/Oracle",
      'const lock = await redis.acquire("session", { ttl }); // Lua CAS',
      "if (!lock) return queue.moveToDelayed(job, backoff());",
      "",
      "const hash = sha256(record);",
      "if (await isFresh(record.key, hash)) return; // idempotent",
      "await analytics.upsert(record); // audit: REQUIRES_NEW",
    ],
  },
  {
    file: "evolvia.md",
    ext: "md",
    slug: "evolvia",
    preview: "metrics",
    lines: [
      "# Evolvia — personal AI operating system",
      "",
      "- AGENTS.md / CLAUDE.md: roles, permissions, quality gates",
      "- subagents: architecture · database · QA",
      "- MCP: files · PostgreSQL schema · Playwright",
      "- LiteLLM routing + token budgets",
    ],
  },
  {
    file: "shareshelf.kt",
    ext: "kt",
    slug: "shareshelf",
    preview: "metrics",
    lines: [
      "// community borrowing: reservations · availability · trust",
      "@RestController",
      "class ReservationController(private val service: ReservationService)",
      "",
      "// AI tooling: read-only PostgreSQL MCP server",
      "// migrations need human sign-off",
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Tiny highlighter: comments, strings, keywords, annotations.         */
/* ------------------------------------------------------------------ */

const KEYWORDS =
  /\b(public|void|class|private|val|const|await|return|if|BEGIN|COMMIT|SELECT|FROM|WHERE|AND|LIMIT|FOR|UPDATE|SET|run|tune)\b/g;

function Highlight({ line }: { line: string }) {
  const commentIdx = (() => {
    const markers = ["//", "--", "#"];
    let idx = -1;
    for (const m of markers) {
      const i = line.indexOf(m);
      if (i !== -1 && (idx === -1 || i < idx)) idx = i;
    }
    // '#' at start of markdown heading counts as comment colour too
    return idx;
  })();
  const code = commentIdx === -1 ? line : line.slice(0, commentIdx);
  const comment = commentIdx === -1 ? "" : line.slice(commentIdx);

  const parts: { t: string; c?: string }[] = [];
  const re = /("[^"]*"|'[^']*'|@\w+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) {
    if (m.index > last) parts.push({ t: code.slice(last, m.index) });
    parts.push({
      t: m[0],
      c: m[0].startsWith("@") ? "var(--syntax-function)" : "var(--syntax-string)",
    });
    last = m.index + m[0].length;
  }
  if (last < code.length) parts.push({ t: code.slice(last) });

  return (
    <>
      {parts.map((p, i) =>
        p.c ? (
          <span key={i} style={{ color: p.c }}>
            {p.t}
          </span>
        ) : (
          <span key={i}>
            {p.t.split(KEYWORDS).map((seg, j) =>
              j % 2 === 1 ? (
                <span key={j} style={{ color: "var(--syntax-keyword)" }}>
                  {seg}
                </span>
              ) : (
                seg
              ),
            )}
          </span>
        ),
      )}
      {comment && <span style={{ color: "var(--syntax-comment)" }}>{comment}</span>}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Previews                                                            */
/* ------------------------------------------------------------------ */

const LEDGER = [
  { acc: "Interest receivable", dr: 420, cr: 0 },
  { acc: "Interest income", dr: 0, cr: 420 },
  { acc: "Loan loss provision expense", dr: 1200, cr: 0 },
  { acc: "Allowance for loan losses", dr: 0, cr: 1200 },
];

function LedgerPreview() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setN((v) => (v >= LEDGER.length + 2 ? 0 : v + 1)), 700);
    return () => window.clearInterval(id);
  }, []);
  const rows = LEDGER.slice(0, Math.min(n, LEDGER.length));
  const dr = rows.reduce((s, r) => s + r.dr, 0);
  const cr = rows.reduce((s, r) => s + r.cr, 0);
  const balanced = rows.length === LEDGER.length;
  return (
    <div className="font-mono-tight text-[11px]">
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 text-muted-foreground border-b border-border pb-1 mb-1">
        <span>account</span>
        <span className="text-right">debit</span>
        <span className="text-right">credit</span>
      </div>
      <div className="min-h-[92px]">
        {rows.map((r) => (
          <div key={r.acc} className="grid grid-cols-[1fr_auto_auto] gap-x-4 py-0.5">
            <span className="truncate">{r.acc}</span>
            <span className="text-right">{r.dr ? r.dr.toLocaleString() : ""}</span>
            <span className="text-right">{r.cr ? r.cr.toLocaleString() : ""}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 border-t border-border pt-1 mt-1">
        <span className={balanced ? "text-primary" : "text-muted-foreground"}>
          {balanced ? "balanced ✓" : "posting…"}
        </span>
        <span className="text-right">{dr.toLocaleString()}</span>
        <span className="text-right">{cr.toLocaleString()}</span>
      </div>
      <div className="mt-3 text-muted-foreground">// preview: close-of-business journal</div>
    </div>
  );
}

function LoadPreview() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setT((v) => (v + 1) % 40), 120);
    return () => window.clearInterval(id);
  }, []);
  const users = Math.min(5000, Math.round((t / 30) * 5000));
  const seats = 48;
  const held = Math.round((Math.min(t, 30) / 30) * seats);
  return (
    <div className="font-mono-tight text-[11px]">
      <div className="flex items-baseline justify-between">
        <span className="text-muted-foreground">concurrent users</span>
        <span className="text-xl text-primary">{users.toLocaleString()}+</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-border overflow-hidden">
        <div
          className="h-full bg-primary transition-all"
          style={{ width: `${(users / 5000) * 100}%` }}
        />
      </div>
      <div className="mt-4 text-muted-foreground">exam seats (row-level lock)</div>
      <div className="mt-2 grid grid-cols-12 gap-1.5">
        {Array.from({ length: seats }).map((_, i) => (
          <span
            key={i}
            className={`size-2.5 rounded-full ${i < held ? "bg-primary" : "bg-border"}`}
          />
        ))}
      </div>
      <div className="mt-3 text-muted-foreground">// preview: peak registration, zero downtime</div>
    </div>
  );
}

function WorkersPreview() {
  const [owner, setOwner] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setOwner((v) => (v + 1) % 5), 900);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="font-mono-tight text-[11px]">
      <div className="text-muted-foreground">workers × 5 · one active session</div>
      <div className="mt-3 space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="w-16 text-muted-foreground">worker-{i + 1}</span>
            <span className="flex-1 h-px bg-border" />
            <span
              className={`px-2 py-0.5 rounded border ${
                i === owner
                  ? "border-primary text-primary bg-primary/10"
                  : "border-border text-muted-foreground"
              }`}
            >
              {i === owner ? "lock ✓" : "waiting"}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 text-muted-foreground">// preview: Redis lock + backoff</div>
    </div>
  );
}

function MetricsPreview({ project }: { project: ProjectDetail }) {
  return (
    <div className="font-mono-tight text-[11px]">
      <div className="grid grid-cols-1 gap-3">
        {project.metrics.map((m) => (
          <div key={m.label} className="flex items-baseline gap-3 border-b border-border pb-2">
            <span className="text-2xl text-primary font-mono-tight font-bold">{m.value}</span>
            <span className="text-muted-foreground">{m.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 text-muted-foreground">// preview: key numbers</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function ProjectsIDE() {
  const [sectionRef, progress] = useScrollProgress<HTMLElement>();
  const [desk, setDesk] = useState(false);
  const [picked, setPicked] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setDesk(mq.matches && !prefersReducedMotion());
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // Desktop: scrolling through the sticky section opens the next file.
  const active = desk ? Math.min(FILES.length - 1, Math.floor(progress * FILES.length)) : picked;
  const file = FILES[active];
  const project = PROJECT_DETAILS.find((p) => p.slug === file.slug);

  const open = (i: number) => {
    if (!desk) {
      setPicked(i);
      return;
    }
    const el = sectionRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const total = el.offsetHeight - window.innerHeight;
    scrollToTarget(top + ((i + 0.5) / FILES.length) * total);
  };

  return (
    <section
      id="work"
      ref={sectionRef}
      className="relative border-b border-border"
      style={{ height: desk ? `${FILES.length * 55 + 60}vh` : undefined }}
    >
      <div className={desk ? "sticky top-0 h-screen flex items-center" : "py-16 md:py-24"}>
        <div className="mx-auto max-w-7xl w-full px-6 md:px-10">
          <div className="font-mono-tight text-xs text-muted-foreground">// 02 selected work</div>
          <h2 className="mt-3 font-mono-tight font-bold text-3xl md:text-5xl tracking-tight">
            open a file<span className="text-primary">.</span> see what I built
            <span className="text-primary">.</span>
          </h2>

          <div className="mt-8 rounded-2xl border border-border bg-card/60 overflow-hidden code-surface">
            {/* window chrome */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border font-mono-tight text-[11px] text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-destructive/70" />
                <span className="size-2 rounded-full bg-accent/70" />
                <span className="size-2 rounded-full bg-primary/70" />
                <span className="ml-3">win-naing-soe / work</span>
              </div>
              <span className="hidden sm:inline">{file.file}</span>
            </div>

            <div className="grid lg:grid-cols-[220px_minmax(0,1fr)_300px] lg:h-[340px]">
              {/* explorer */}
              <nav
                aria-label="Project files"
                className="border-b lg:border-b-0 lg:border-r border-border p-3 font-mono-tight text-xs flex lg:block gap-1 overflow-x-auto"
              >
                <div className="hidden lg:block text-muted-foreground px-2 pb-2">v work/</div>
                {FILES.map((f, i) => (
                  <button
                    key={f.file}
                    type="button"
                    aria-current={i === active}
                    onClick={() => open(i)}
                    className={`shrink-0 lg:w-full text-left flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors cursor-pointer ${
                      i === active
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                    }`}
                  >
                    <span className="text-[9px] uppercase w-8 shrink-0 opacity-70">{f.ext}</span>
                    <span className="whitespace-nowrap">{f.file}</span>
                  </button>
                ))}
              </nav>

              {/* editor: lines type in when a file opens */}
              <div className="border-b lg:border-b-0 lg:border-r border-border p-4 min-w-0 overflow-hidden">
                <pre key={file.file} className="font-mono-tight text-[12px] leading-6">
                  {file.lines.map((l, i) => (
                    <div
                      key={i}
                      className="flex v2-type-line"
                      style={{ animationDelay: `${i * 45}ms` }}
                    >
                      <span className="w-8 shrink-0 text-right pr-3 text-muted-foreground/60 select-none">
                        {i + 1}
                      </span>
                      <code className="whitespace-pre-wrap break-words min-w-0">
                        <Highlight line={l} />
                      </code>
                    </div>
                  ))}
                </pre>
              </div>

              {/* preview */}
              <div className="p-4 overflow-hidden">
                {file.preview === "ledger" && <LedgerPreview />}
                {file.preview === "load" && <LoadPreview />}
                {file.preview === "workers" && <WorkersPreview />}
                {file.preview === "metrics" && project && <MetricsPreview project={project} />}
              </div>
            </div>

            {/* status bar */}
            <div className="flex items-center justify-between gap-3 px-4 py-2 border-t border-border font-mono-tight text-[11px] text-muted-foreground">
              <span className="truncate">
                <span className="text-primary">●</span> main · {file.file} ·{" "}
                {project?.stack.slice(0, 3).join(" · ")}
              </span>
              <span className="hidden lg:inline shrink-0">
                {desk && active < FILES.length - 1 ? "scroll to open the next file" : ""}
              </span>
              {project && (
                <Link
                  to="/work/$slug"
                  params={{ slug: project.slug }}
                  className="shrink-0 text-primary hover:underline"
                >
                  read case study →
                </Link>
              )}
            </div>
          </div>
          <p className="mt-3 font-mono-tight text-[11px] text-muted-foreground">
            // snippets are short sketches of each project, not production code.
          </p>
        </div>
      </div>
    </section>
  );
}
