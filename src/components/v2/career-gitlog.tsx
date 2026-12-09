import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/* Career as a git history. lane 0 = main, lane 1 = a job branch.      */
/* Hashes are decorative.                                              */
/* ------------------------------------------------------------------ */

type Commit = {
  hash: string;
  msg: string;
  date: string;
  lane: 0 | 1;
  kind?: "fork" | "merge";
  branch?: string;
  tag?: string;
  head?: boolean;
};

const COMMITS: Commit[] = [
  {
    hash: "a1f3c2e",
    msg: "init: B.E. Electronics, Technological University Kalay",
    date: "2018",
    lane: 0,
  },
  {
    hash: "4be91d0",
    msg: "checkout -b dir-ace (Daiwa Institute of Research Group)",
    date: "Nov 2019",
    lane: 0,
    kind: "fork",
  },
  {
    hash: "9c2e7a1",
    msg: "feat: junior programmer — Selenium suite for derivative calc",
    date: "Mar 2020",
    lane: 1,
    branch: "dir-ace",
  },
  {
    hash: "e07b3f4",
    msg: "feat: JLPT registration backend — 5,000+ concurrent users",
    date: "Nov 2020",
    lane: 1,
  },
  {
    hash: "0d7f5b3",
    msg: "tag: president's award — best system development",
    date: "Sep 2021",
    lane: 1,
    tag: "award",
  },
  {
    hash: "51ac9e2",
    msg: "promote: senior programmer — SIMM stored procedures, KPI dashboard",
    date: "Apr 2022",
    lane: 1,
  },
  {
    hash: "b8d40c6",
    msg: "promote: senior engineer — stock-exchange SDLC, mentored 11",
    date: "Apr 2023",
    lane: 1,
  },
  {
    hash: "2f6e1a9",
    msg: "tag: president's award — productivity & QA",
    date: "2024",
    lane: 1,
    tag: "award",
  },
  { hash: "7a93d15", msg: "merge branch 'dir-ace'", date: "Jan 2025", lane: 0, kind: "merge" },
  {
    hash: "c4e2b70",
    msg: "checkout -b msis (Mifos / Fineract core banking)",
    date: "Feb 2025",
    lane: 0,
    kind: "fork",
  },
  {
    hash: "93fd6a8",
    msg: "feat: Fineract live for 3 microfinance institutions",
    date: "2025",
    lane: 1,
    branch: "msis",
  },
  {
    hash: "6b1c0e3",
    msg: "feat: Spring Batch — accrual, NPL, loan loss provisioning",
    date: "2025",
    lane: 1,
  },
  {
    hash: "e5d8a42",
    msg: "ops: blue-green deploys with automatic rollback",
    date: "2026",
    lane: 1,
  },
  { hash: "1e7f9b5", msg: "merge branch 'msis'", date: "Jun 2026", lane: 0, kind: "merge" },
  {
    hash: "f2a6c81",
    msg: "checkout -b erp (enterprise ERP & WMS)",
    date: "Jul 2026",
    lane: 0,
    kind: "fork",
  },
  {
    hash: "8c0d3e6",
    msg: "refactor: Java EE (JSP/Servlet) → Spring Boot REST + React",
    date: "now",
    lane: 1,
    branch: "erp",
    head: true,
  },
];

const ROW = 44;
const X0 = 14;
const X1 = 40;
const MID = ROW / 2;

/** Which lanes are active above / below each row. */
function laneState(i: number) {
  let inBranch = false;
  for (let k = 0; k < i; k++) {
    const c = COMMITS[k];
    if (c.kind === "fork") inBranch = true;
    if (c.kind === "merge") inBranch = false;
  }
  const c = COMMITS[i];
  const above = inBranch && c.kind !== "fork";
  let below = inBranch;
  if (c.kind === "fork") below = true;
  if (c.kind === "merge") below = false;
  if (c.head) below = false;
  return { above, below };
}

function Graph({ i }: { i: number }) {
  const c = COMMITS[i];
  const { above, below } = laneState(i);
  const isFirst = i === 0;
  const isLast = i === COMMITS.length - 1;
  const nodeX = c.lane === 0 ? X0 : X1;
  const stroke = "var(--color-primary)";
  const muted = "color-mix(in oklch, var(--color-foreground) 35%, transparent)";
  return (
    <svg width={56} height={ROW} className="shrink-0" aria-hidden>
      {/* main lane */}
      {!isFirst && <line x1={X0} y1={0} x2={X0} y2={MID} stroke={muted} strokeWidth={1.5} />}
      {!isLast && <line x1={X0} y1={MID} x2={X0} y2={ROW} stroke={muted} strokeWidth={1.5} />}
      {/* branch lane */}
      {c.lane === 1 && above && (
        <line x1={X1} y1={0} x2={X1} y2={MID} stroke={stroke} strokeWidth={1.5} />
      )}
      {c.lane === 1 && below && (
        <line x1={X1} y1={MID} x2={X1} y2={ROW} stroke={stroke} strokeWidth={1.5} />
      )}
      {c.kind === "fork" && (
        <path
          d={`M${X0} ${MID} C ${X0} ${ROW}, ${X1} ${MID}, ${X1} ${ROW}`}
          fill="none"
          stroke={stroke}
          strokeWidth={1.5}
        />
      )}
      {c.kind === "merge" && (
        <path
          d={`M${X1} 0 C ${X1} ${MID}, ${X0} 0, ${X0} ${MID}`}
          fill="none"
          stroke={stroke}
          strokeWidth={1.5}
        />
      )}
      {/* node */}
      {c.kind === "merge" ? (
        <rect
          x={nodeX - 5}
          y={MID - 5}
          width={10}
          height={10}
          fill="var(--color-background)"
          stroke={stroke}
          strokeWidth={1.5}
        />
      ) : (
        <circle
          cx={nodeX}
          cy={MID}
          r={c.head ? 6 : 4.5}
          fill={c.head || c.tag ? stroke : "var(--color-background)"}
          stroke={c.lane === 1 ? stroke : muted}
          strokeWidth={1.5}
        />
      )}
    </svg>
  );
}

export function CareerGitLog() {
  const listRef = useRef<HTMLOListElement | null>(null);
  const [visible, setVisible] = useState(0);

  // The graph "draws" as you scroll: each row appears once it passes
  // 85% of the viewport height.
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(COMMITS.length);
      return;
    }
    let raf = 0;
    const tick = () => {
      const r = el.getBoundingClientRect();
      const line = window.innerHeight * 0.85;
      const n = Math.max(0, Math.min(COMMITS.length, Math.ceil((line - r.top) / ROW)));
      setVisible((v) => (n > v ? n : v));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section id="career" className="relative py-16 md:py-24 border-b border-border">
      <div className="mx-auto max-w-7xl px-6 md:px-10">
        <div className="font-mono-tight text-xs text-muted-foreground">// 03 career</div>
        <h2 className="mt-3 font-mono-tight font-bold text-3xl md:text-5xl tracking-tight">
          six years<span className="text-primary">.</span> one clean history
          <span className="text-primary">.</span>
        </h2>

        <div className="mt-8 rounded-2xl border border-border bg-card/60 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-border font-mono-tight text-[11px] text-muted-foreground">
            <span className="text-primary">$</span> git log --graph --reverse --oneline
          </div>
          <ol ref={listRef} className="px-2 md:px-4 py-3">
            {COMMITS.map((c, i) => (
              <li
                key={c.hash}
                className={`flex items-center gap-2 md:gap-3 font-mono-tight text-[11px] md:text-xs transition-all duration-500 ${
                  i < visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
                }`}
                style={{ height: ROW }}
              >
                <Graph i={i} />
                <span className="hidden sm:inline w-16 shrink-0 text-muted-foreground/70">
                  {c.hash}
                </span>
                <span
                  className={`flex-1 min-w-0 truncate max-sm:whitespace-normal max-sm:line-clamp-2 max-sm:leading-tight ${c.lane === 1 || c.head ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {c.msg}
                </span>
                {c.branch && (
                  <span className="hidden md:inline shrink-0 rounded border border-primary/40 px-1.5 py-0.5 text-[10px] text-primary">
                    {c.branch}
                  </span>
                )}
                {c.tag && (
                  <span className="hidden md:inline shrink-0 rounded border border-accent/50 px-1.5 py-0.5 text-[10px] text-accent">
                    🏆 {c.tag}
                  </span>
                )}
                {c.head && (
                  <span className="shrink-0 rounded bg-primary/15 border border-primary/50 px-1.5 py-0.5 text-[10px] text-primary">
                    HEAD
                  </span>
                )}
                <span className="w-14 md:w-16 shrink-0 text-right text-muted-foreground/70">
                  {c.date}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
