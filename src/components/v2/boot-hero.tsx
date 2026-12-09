import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "./motion";

/* ------------------------------------------------------------------ */
/* Boot: types the command, then fills each line with dots and "ok".   */
/* ------------------------------------------------------------------ */

const CMD = "wns --boot";
const LINES: [string, string][] = [
  ["> starting jvm", "ok"],
  ["> connecting ledger", "ok"],
  ["> reconciling accounts", "balanced"],
  ["> assembling wordmark", "ok"],
];
const PAD = 26;

function BootLog({ onDone }: { onDone: () => void }) {
  const [cmd, setCmd] = useState("");
  const [lines, setLines] = useState<{ text: string; status?: string }[]>([]);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (prefersReducedMotion()) {
      setCmd(CMD);
      setLines(LINES.map(([t, s]) => ({ text: `${t} ${".".repeat(PAD - t.length)}`, status: s })));
      doneRef.current();
      return;
    }
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };
    let i = 0;
    const type = () => {
      i += 1;
      setCmd(CMD.slice(0, i));
      if (i < CMD.length) {
        later(type, 38 + Math.random() * 40);
        return;
      }
      let k = 0;
      const next = () => {
        if (k >= LINES.length) {
          later(() => doneRef.current(), 140);
          return;
        }
        const [label, status] = LINES[k];
        const idx = k;
        k += 1;
        let dots = 0;
        const pad = PAD - label.length;
        const dot = () => {
          dots += 1;
          const done = dots >= pad;
          setLines((ls) => {
            const copy = [...ls];
            copy[idx] = {
              text: `${label} ${".".repeat(Math.min(dots, pad))}`,
              status: done ? status : undefined,
            };
            return copy;
          });
          if (!done) later(dot, 9);
          else later(next, 110);
        };
        dot();
      };
      later(next, 120);
    };
    later(type, 300);
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  return (
    <div className="font-mono-tight text-[12px] leading-relaxed text-muted-foreground min-h-[96px]">
      <div className="text-foreground">
        <span className="text-primary">$ </span>
        {cmd}
        <span className="animate-blink text-primary">▍</span>
      </div>
      {lines.map((l, i) => (
        <div key={i}>
          {l.text} {l.status && <span className="text-primary">{l.status}</span>}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Wordmark made of square points on a lattice. Cursor repels points,  */
/* click scatters and rebuilds. Frame-time scaled, paused offscreen.   */
/* ------------------------------------------------------------------ */

type P = { x: number; y: number; tx: number; ty: number; vx: number; vy: number; accent: boolean };

function readVar(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function Wordmark({ start }: { start: boolean }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!start) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = prefersReducedMotion();

    let W = 0;
    let H = 0;
    let gap = 6;
    let size = 3;
    let pts: P[] = [];
    const mouse = { x: -9999, y: -9999 };
    let visible = true;
    let raf = 0;
    let last = performance.now();

    const build = (fromScatter: boolean) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = wrap.clientWidth;
      H = wrap.clientHeight;
      const narrow = W < 700;
      gap = narrow ? 5 : 7;
      size = narrow ? 3 : 4;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const off = document.createElement("canvas");
      off.width = W;
      off.height = H;
      const o = off.getContext("2d");
      if (!o) return;
      const lines = narrow ? ["win naing", "soe."] : ["win naing soe."];
      let fs = narrow ? 110 : 200;
      const font = () => `700 ${fs}px "JetBrains Mono", ui-monospace, monospace`;
      o.font = font();
      const widest = () => Math.max(...lines.map((l) => o.measureText(l).width));
      while ((widest() > W * 0.94 || fs * lines.length * 1.05 > H * 0.5) && fs > 24) {
        fs -= 4;
        o.font = font();
      }
      o.textBaseline = "middle";
      o.fillStyle = "#000";
      const lineH = fs * 1.02;
      const x0 = (W - widest()) / 2;
      const top = H / 2 - ((lines.length - 1) * lineH) / 2;
      lines.forEach((l, i) => o.fillText(l, x0, top + i * lineH));

      const lastLine = lines[lines.length - 1];
      const periodX = x0 + o.measureText(lastLine.slice(0, -1)).width;
      const lastY = top + (lines.length - 1) * lineH;
      const data = o.getImageData(0, 0, W, H).data;
      const next: P[] = [];
      for (let y = 0; y < H; y += gap) {
        for (let x = 0; x < W; x += gap) {
          if (data[(y * W + x) * 4 + 3] > 140) {
            const accent = x >= periodX && Math.abs(y - lastY) < lineH / 2;
            next.push({
              x: fromScatter || reduce ? x : Math.random() * W,
              y: fromScatter || reduce ? y : Math.random() * H,
              tx: x,
              ty: y,
              vx: 0,
              vy: 0,
              accent,
            });
          }
        }
      }
      pts = next;
    };

    const draw = (dt: number) => {
      const fg = readVar("--foreground", "#f2ecdf");
      const accent = readVar("--primary", "#4fe08b");
      ctx.clearRect(0, 0, W, H);
      const k = Math.min(dt / 16.7, 3);
      for (const p of pts) {
        if (!reduce) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 6400) {
            const d = Math.sqrt(d2) || 1;
            const f = ((6400 - d2) / 6400) * 4;
            p.vx += (dx / d) * f * k;
            p.vy += (dy / d) * f * k;
          }
          p.vx += (p.tx - p.x) * 0.07 * k;
          p.vy += (p.ty - p.y) * 0.07 * k;
          const damp = Math.pow(0.8, k);
          p.vx *= damp;
          p.vy *= damp;
          p.x += p.vx * k;
          p.y += p.vy * k;
        }
        ctx.fillStyle = p.accent ? accent : fg;
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      }
    };

    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      if (visible) draw(dt);
      raf = requestAnimationFrame(loop);
    };

    build(false);
    if (reduce) draw(16);
    else raf = requestAnimationFrame(loop);

    const io = new IntersectionObserver((es) => {
      visible = es.some((e) => e.isIntersecting);
    });
    io.observe(canvas);

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };
    const onClick = () => {
      if (reduce) return;
      for (const p of pts) {
        p.vx = (Math.random() - 0.5) * 40;
        p.vy = (Math.random() - 0.5) * 40;
      }
    };
    let firstResize = true;
    const ro = new ResizeObserver(() => {
      if (firstResize) {
        firstResize = false;
        return;
      }
      build(true);
      if (reduce) draw(16);
    });
    ro.observe(wrap);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
    };
  }, [start]);

  return (
    <div ref={wrapRef} className="absolute inset-0">
      <canvas ref={canvasRef} className="block touch-none" role="img" aria-label="win naing soe." />
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function BootHero({ onOpenResume }: { onOpenResume?: () => void }) {
  const [booted, setBooted] = useState(false);

  return (
    <section
      id="top"
      className="relative h-[100svh] min-h-[620px] overflow-hidden border-b border-border"
    >
      <div className="hero-dark-backdrop" aria-hidden />
      <Wordmark start={booted} />

      <div className="pointer-events-none relative mx-auto max-w-7xl h-full px-6 md:px-10 pt-24 pb-10 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-4">
          <BootLog onDone={() => setBooted(true)} />
          <div className="hidden md:block font-mono-tight text-[11px] text-muted-foreground text-right leading-relaxed">
            <div>// hello, world.</div>
            <div>// move your cursor. click to rebuild.</div>
          </div>
        </div>

        <div
          className={`flex flex-col md:flex-row md:items-end md:justify-between gap-6 transition-opacity duration-700 ${
            booted ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="max-w-xl">
            <p className="font-mono-tight text-xs text-primary">
              correct. secure. idempotent. tested. observable. shipped.
            </p>
            <p className="mt-3 text-sm md:text-base text-foreground/85 leading-relaxed">
              Senior Software Engineer — backend, full-stack and AI-assisted. Six years building
              core banking (Apache Fineract), stock-exchange and Enterprise ERP systems.
            </p>
          </div>
          <div className="pointer-events-auto flex flex-wrap gap-3">
            <a
              href="#work"
              data-magnetic
              className="inline-flex items-center gap-1 rounded-full bg-foreground px-6 py-3 font-mono-tight text-sm text-background"
            >
              open ~/work<span className="text-primary">_</span>
            </a>
            {onOpenResume && (
              <button
                type="button"
                data-magnetic
                onClick={onOpenResume}
                className="inline-flex items-center rounded-full border border-border px-6 py-3 font-mono-tight text-sm text-foreground hover:border-foreground/60 transition-colors"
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
