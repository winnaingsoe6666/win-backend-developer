import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion, useScrollProgress } from "./motion";

/* ------------------------------------------------------------------ */
/* "six words" — sticky on desktop: scrolling steps through the words, */
/* and a square-point field morphs into a glyph for each word.          */
/* ------------------------------------------------------------------ */

const WORDS: { word: string; line: string }[] = [
  { word: "correct.", line: "Double-entry ledgers that balance at every close of business." },
  {
    word: "secure.",
    line: "Spring Security, least-privilege access, read-only AI tooling on real data.",
  },
  {
    word: "idempotent.",
    line: "Safe to retry: content-hashed imports and idempotent payment reconciliation.",
  },
  {
    word: "tested.",
    line: "Tests first — JUnit, Cypress, Selenium and load tests before production.",
  },
  {
    word: "observable.",
    line: "Health checks, logs and audit trails that survive failure, not just success.",
  },
  {
    word: "shipped.",
    line: "Blue-green releases with automatic rollback and one-command recovery.",
  },
];

/** Draw glyph i into a mask canvas of size w×h. */
function drawGlyph(o: CanvasRenderingContext2D, i: number, w: number, h: number) {
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) * 0.32;
  o.fillStyle = "#000";
  o.strokeStyle = "#000";
  o.lineCap = "square";
  o.lineWidth = R * 0.16;
  o.textAlign = "center";
  o.textBaseline = "middle";
  switch (i) {
    case 0: // dr = cr
      o.font = `700 ${R * 0.62}px "JetBrains Mono", monospace`;
      o.fillText("dr = cr", cx, cy);
      break;
    case 1: // padlock
      o.beginPath();
      o.arc(cx, cy - R * 0.25, R * 0.45, Math.PI, 0);
      o.stroke();
      o.fillRect(cx - R * 0.75, cy - R * 0.25, R * 1.5, R * 1.05);
      break;
    case 2: // retry loop
      o.beginPath();
      o.arc(cx, cy, R * 0.7, Math.PI * 0.15, Math.PI * 1.75);
      o.stroke();
      o.beginPath();
      o.moveTo(cx + R * 0.95, cy - R * 0.55);
      o.lineTo(cx + R * 0.62, cy - R * 0.05);
      o.lineTo(cx + R * 0.25, cy - R * 0.55);
      o.closePath();
      o.fill();
      break;
    case 3: // checked box
      o.strokeRect(cx - R * 0.75, cy - R * 0.75, R * 1.5, R * 1.5);
      o.beginPath();
      o.moveTo(cx - R * 0.42, cy);
      o.lineTo(cx - R * 0.08, cy + R * 0.34);
      o.lineTo(cx + R * 0.48, cy - R * 0.36);
      o.stroke();
      break;
    case 4: // eye / rings
      o.beginPath();
      o.ellipse(cx, cy, R * 0.95, R * 0.55, 0, 0, Math.PI * 2);
      o.stroke();
      o.beginPath();
      o.arc(cx, cy, R * 0.26, 0, Math.PI * 2);
      o.fill();
      break;
    default: // >_
      o.font = `700 ${R * 1.3}px "JetBrains Mono", monospace`;
      o.fillText(">_", cx, cy);
  }
}

type Pt = { x: number; y: number; tx: number; ty: number; on: boolean; a: number };

function GlyphField({ index }: { index: number }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const indexRef = useRef(index);
  const setTargetsRef = useRef<((i: number) => void) | null>(null);

  useEffect(() => {
    indexRef.current = index;
    setTargetsRef.current?.(index);
  }, [index]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = prefersReducedMotion();
    let W = 0;
    let H = 0;
    const gap = 9;
    let masks: { x: number; y: number }[][] = [];
    let pts: Pt[] = [];
    let raf = 0;
    let last = performance.now();
    let visible = true;
    const mouse = { x: -9999, y: -9999 };

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      W = wrap.clientWidth;
      H = wrap.clientHeight;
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
      masks = WORDS.map((_, i) => {
        o.clearRect(0, 0, W, H);
        drawGlyph(o, i, W, H);
        const d = o.getImageData(0, 0, W, H).data;
        const list: { x: number; y: number }[] = [];
        for (let y = gap / 2; y < H; y += gap) {
          for (let x = gap / 2; x < W; x += gap) {
            if (d[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 120) list.push({ x, y });
          }
        }
        return list;
      });
      const n = Math.max(...masks.map((m) => m.length));
      pts = Array.from({ length: n }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        tx: 0,
        ty: 0,
        on: false,
        a: 0,
      }));
      setTargets(indexRef.current);
    };

    const setTargets = (i: number) => {
      const m = masks[i] ?? [];
      pts.forEach((p, k) => {
        if (k < m.length) {
          p.tx = m[k].x;
          p.ty = m[k].y;
          p.on = true;
        } else {
          p.tx = Math.round((Math.random() * W) / gap) * gap + gap / 2;
          p.ty = Math.round((Math.random() * H) / gap) * gap + gap / 2;
          p.on = false;
        }
      });
    };
    setTargetsRef.current = setTargets;

    const draw = (dt: number) => {
      const fg =
        getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim() ||
        "#eee";
      const ac =
        getComputedStyle(document.documentElement).getPropertyValue("--primary").trim() ||
        "#4fe08b";
      ctx.clearRect(0, 0, W, H);
      const k = Math.min(dt / 16.7, 3);
      for (const p of pts) {
        if (reduce) {
          p.x = p.tx;
          p.y = p.ty;
          p.a = p.on ? 1 : 0.12;
        } else {
          let tx = p.tx;
          let ty = p.ty;
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 3600) {
            const d = Math.sqrt(d2) || 1;
            tx += (dx / d) * (60 - d) * 0.6;
            ty += (dy / d) * (60 - d) * 0.6;
          }
          p.x += (tx - p.x) * 0.12 * k;
          p.y += (ty - p.y) * 0.12 * k;
          p.a += ((p.on ? 1 : 0.12) - p.a) * 0.1 * k;
        }
        ctx.globalAlpha = p.a;
        ctx.fillStyle = p.on && p.a > 0.9 && Math.random() < 0.002 ? ac : fg;
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      if (visible) draw(dt);
      raf = requestAnimationFrame(loop);
    };

    build();
    raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => build());
    ro.observe(wrap);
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
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      setTargetsRef.current = null;
    };
  }, []);

  return (
    <div ref={wrapRef} className="relative h-full w-full">
      <canvas ref={canvasRef} className="block" aria-hidden />
    </div>
  );
}

export function Principles() {
  const [ref, progress] = useScrollProgress<HTMLDivElement>();
  const [desk, setDesk] = useState(false);
  const [auto, setAuto] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setDesk(mq.matches && !prefersReducedMotion());
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    if (desk) return;
    const id = window.setInterval(() => setAuto((v) => (v + 1) % WORDS.length), 2800);
    return () => window.clearInterval(id);
  }, [desk]);

  const index = desk ? Math.min(WORDS.length - 1, Math.floor(progress * WORDS.length)) : auto;

  return (
    <section
      id="principles"
      ref={ref}
      className="relative border-b border-border"
      style={{ height: desk ? `${WORDS.length * 70 + 60}vh` : undefined }}
    >
      <div className={desk ? "sticky top-0 h-screen" : ""}>
        <div className="mx-auto max-w-7xl h-full px-6 md:px-10 py-16 lg:py-0 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <div className="font-mono-tight text-xs text-muted-foreground">// 01 how I work</div>
            <h2 className="mt-3 font-mono-tight font-bold text-3xl md:text-5xl tracking-tight">
              six words<span className="text-primary">.</span> one way of building
              <span className="text-primary">.</span>
            </h2>
            <ol className="mt-8 border-t border-border">
              {WORDS.map((w, i) => (
                <li key={w.word} className="border-b border-border">
                  <button
                    type="button"
                    onClick={() => setAuto(i)}
                    className="w-full text-left grid grid-cols-[36px_1fr] items-baseline py-3 cursor-pointer"
                  >
                    <span className="font-mono-tight text-[11px] text-muted-foreground">
                      0{i + 1}
                    </span>
                    <span>
                      <span
                        className={`font-mono-tight text-xl md:text-2xl transition-colors ${
                          i === index ? "text-foreground" : "text-muted-foreground/60"
                        }`}
                      >
                        {w.word.slice(0, -1)}
                        <span className={i === index ? "text-primary" : ""}>.</span>
                      </span>
                      <span
                        className={`block overflow-hidden text-sm text-muted-foreground transition-all duration-500 ${
                          i === index ? "max-h-20 mt-1 opacity-100" : "max-h-0 opacity-0"
                        }`}
                      >
                        {w.line}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="h-[300px] md:h-[420px] lg:h-[520px] rounded-2xl border border-border relative">
            <GlyphField index={index} />
            <div className="absolute bottom-3 left-4 font-mono-tight text-[11px] text-muted-foreground">
              // {WORDS[index].word.slice(0, -1)}.glyph
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
