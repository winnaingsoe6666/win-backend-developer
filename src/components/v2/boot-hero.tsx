import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/* Boot sequence: terminal lines that "type in" one after another.     */
/* ------------------------------------------------------------------ */

const BOOT_LINES: { text: string; status?: string }[] = [
  { text: "$ wns --boot" },
  { text: "> starting jvm ............", status: "ok" },
  { text: "> connecting ledger .......", status: "ok" },
  { text: "> reconciling accounts ....", status: "balanced" },
  { text: "> assembling wordmark .....", status: "ok" },
];

function BootLog({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(BOOT_LINES.length);
      doneRef.current();
      return;
    }
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setShown(i);
      if (i >= BOOT_LINES.length) {
        window.clearInterval(id);
        doneRef.current();
      }
    }, 320);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="font-mono-tight text-[11px] leading-relaxed text-muted-foreground">
      {BOOT_LINES.slice(0, shown).map((l, i) => (
        <div key={i} className={i === 0 ? "text-foreground" : ""}>
          {l.text} {l.status && <span className="text-primary">{l.status}</span>}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dot wordmark: the name is sampled into points on a dot lattice and  */
/* particles fly into place. Cursor pushes dots away; click rebuilds.  */
/* ------------------------------------------------------------------ */

type Particle = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  accent: boolean;
};

function readColor(varName: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v || fallback;
}

function DotWordmark({ start }: { start: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: -9999, y: -9999 });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!start) return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let gap = 5;
    let dot = 3.4;

    const build = (scatter: boolean) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = wrap.clientWidth;
      const narrow = width < 640;
      height = narrow ? 200 : 230;
      gap = narrow ? 4 : 5;
      dot = narrow ? 2.6 : 3.4;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Draw the text off-screen and sample it on the lattice.
      const off = document.createElement("canvas");
      off.width = width;
      off.height = height;
      const o = off.getContext("2d");
      if (!o) return;
      o.fillStyle = "#000";
      o.textBaseline = "middle";
      const lines = narrow ? ["Win Naing", "Soe."] : ["Win Naing Soe."];
      let size = narrow ? 84 : 150;
      o.font = `800 ${size}px "Inter", system-ui, sans-serif`;
      const widest = () => Math.max(...lines.map((l) => o.measureText(l).width));
      while (widest() > width * 0.96 && size > 20) {
        size -= 4;
        o.font = `800 ${size}px "Inter", system-ui, sans-serif`;
      }
      const lineH = size * 0.98;
      const top = height / 2 - ((lines.length - 1) * lineH) / 2;
      lines.forEach((l, i) => o.fillText(l, 0, top + i * lineH));

      const data = o.getImageData(0, 0, width, height).data;
      const targets: { x: number; y: number }[] = [];
      for (let y = 0; y < height; y += gap) {
        for (let x = 0; x < width; x += gap) {
          if (data[(y * width + x) * 4 + 3] > 128) targets.push({ x, y });
        }
      }

      // The final "." is drawn in the accent colour.
      const periodStart = width; // fallback: none
      const lastLine = lines[lines.length - 1];
      const beforeDot = o.measureText(lastLine.slice(0, -1)).width;
      const dotLineY = top + (lines.length - 1) * lineH;

      particlesRef.current = targets.map((t) => {
        const isPeriod =
          t.x >= beforeDot && t.x < periodStart && Math.abs(t.y - dotLineY) < lineH / 2;
        return {
          x: scatter || reduce ? t.x : Math.random() * width,
          y: scatter || reduce ? t.y : Math.random() * height,
          tx: t.x,
          ty: t.y,
          vx: 0,
          vy: 0,
          accent: isPeriod,
        };
      });
    };

    const scatterAll = () => {
      for (const p of particlesRef.current) {
        p.vx = (Math.random() - 0.5) * 30;
        p.vy = (Math.random() - 0.5) * 30;
      }
    };

    const frame = () => {
      const primary = readColor("--primary", "#4fe08b");
      const accent = readColor("--accent", "#d8a35e");
      ctx.clearRect(0, 0, width, height);
      const m = mouseRef.current;
      for (const p of particlesRef.current) {
        const dx = p.x - m.x;
        const dy = p.y - m.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 3600) {
          const f = (3600 - d2) / 3600;
          p.vx += (dx / Math.sqrt(d2 + 0.01)) * f * 3;
          p.vy += (dy / Math.sqrt(d2 + 0.01)) * f * 3;
        }
        p.vx += (p.tx - p.x) * 0.06;
        p.vy += (p.ty - p.y) * 0.06;
        p.vx *= 0.82;
        p.vy *= 0.82;
        p.x += p.vx;
        p.y += p.vy;
        ctx.fillStyle = p.accent ? accent : primary;
        ctx.beginPath();
        ctx.arc(p.x, p.y, dot / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      rafRef.current = window.requestAnimationFrame(frame);
    };

    const drawStatic = () => {
      const primary = readColor("--primary", "#4fe08b");
      const accent = readColor("--accent", "#d8a35e");
      ctx.clearRect(0, 0, width, height);
      for (const p of particlesRef.current) {
        ctx.fillStyle = p.accent ? accent : primary;
        ctx.beginPath();
        ctx.arc(p.tx, p.ty, dot / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    build(false);
    if (reduce) drawStatic();
    else rafRef.current = window.requestAnimationFrame(frame);

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouseRef.current = { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onLeave = () => {
      mouseRef.current = { x: -9999, y: -9999 };
    };
    const onClick = () => {
      if (!reduce) scatterAll();
    };
    const onResize = () => {
      build(true);
      if (reduce) drawStatic();
    };

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);
    window.addEventListener("resize", onResize);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
    };
  }, [start]);

  return (
    <div ref={wrapRef} className="relative w-full">
      <canvas
        ref={canvasRef}
        className="block w-full cursor-crosshair touch-none"
        role="img"
        aria-label="Win Naing Soe"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */

const PRINCIPLES = ["correct.", "secure.", "idempotent.", "tested.", "observable.", "shipped."];

export function BootHero({ onOpenResume }: { onOpenResume?: () => void }) {
  const [booted, setBooted] = useState(false);

  return (
    <section
      id="top"
      className="relative overflow-hidden pt-24 pb-14 md:pt-28 md:pb-20 border-b border-border"
    >
      <div className="hero-dark-backdrop" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-6 md:px-10">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <BootLog onDone={() => setBooted(true)} />
          <div className="font-mono-tight text-[11px] text-muted-foreground md:text-right leading-relaxed">
            <div>// hello, world.</div>
            <div className="hidden md:block">// move your cursor. click to rebuild.</div>
            <div className="md:hidden">// tap to rebuild.</div>
          </div>
        </div>

        <div className="mt-8 md:mt-10 min-h-[200px] md:min-h-[230px]">
          <DotWordmark start={booted} />
        </div>

        <div
          className={`mt-8 grid md:grid-cols-12 gap-6 transition-opacity duration-700 ${
            booted ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="md:col-span-7">
            <p className="font-mono-tight text-xs uppercase tracking-[0.2em] text-primary">
              {PRINCIPLES.join(" ")}
            </p>
            <p className="mt-3 text-base md:text-lg text-foreground/90 leading-relaxed max-w-2xl">
              Senior Software Engineer — backend, full-stack &amp; AI-assisted. Six years building
              core banking (Apache Fineract), stock-exchange and Enterprise ERP systems on Java and
              Spring Boot.
            </p>
          </div>
          <div className="md:col-span-5 flex flex-wrap items-end md:justify-end gap-3">
            <a
              href="#work"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              open ~/work <span aria-hidden>→</span>
            </a>
            {onOpenResume && (
              <button
                type="button"
                onClick={onOpenResume}
                className="inline-flex items-center gap-2 rounded-full border border-primary/50 bg-primary/10 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
              >
                resume.pdf
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
