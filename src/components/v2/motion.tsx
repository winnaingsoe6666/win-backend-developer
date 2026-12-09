import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/* Shared motion helpers for the /v2 prototype.                        */
/* Our own implementation of common techniques: smooth scroll (Lenis), */
/* custom cursor, magnetic buttons, scroll progress, scroll velocity.  */
/* ------------------------------------------------------------------ */

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function hasFinePointer() {
  return (
    typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches
  );
}

type LenisLike = {
  raf: (t: number) => void;
  scrollTo: (t: number | string, o?: object) => void;
  destroy: () => void;
};

let lenisRef: LenisLike | null = null;

/** Smooth-scroll the page (falls back to native smooth scroll). */
export function scrollToTarget(target: string | number) {
  if (lenisRef) {
    lenisRef.scrollTo(target === "#top" ? 0 : target, { duration: 1.3 });
    return;
  }
  if (typeof target === "number") {
    window.scrollTo({ top: target, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    return;
  }
  const el = target === "#top" ? document.body : document.querySelector(target);
  el?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/** Lenis smooth scroll + in-page anchor handling. Mount once per page. */
export function SmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let raf = 0;
    let alive = true;
    import("lenis").then(({ default: Lenis }) => {
      if (!alive) return;
      const l = new Lenis({ lerp: 0.1, smoothWheel: true }) as unknown as LenisLike;
      lenisRef = l;
      const loop = (t: number) => {
        l.raf(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    });

    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest(
        'a[href^="#"]',
      ) as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute("href") ?? "";
      if (href.length < 2) return;
      e.preventDefault();
      scrollToTarget(href);
    };
    document.addEventListener("click", onClick);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      lenisRef?.destroy();
      lenisRef = null;
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}

/** Crosshair cursor with an underscore caret; shows [ ] over interactive elements. */
export function TerminalCursor() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!hasFinePointer()) return;
    setEnabled(true);
    document.documentElement.classList.add("v2-has-cursor");
    const reduce = prefersReducedMotion();
    let tx = window.innerWidth / 2;
    let ty = window.innerHeight / 2;
    let cx = tx;
    let cy = ty;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
    };
    const onOver = (e: PointerEvent) => {
      const hit = (e.target as HTMLElement | null)?.closest(
        "a, button, [data-magnetic], [role='button'], summary",
      );
      ref.current?.classList.toggle("is-hover", !!hit);
    };
    const loop = () => {
      const k = reduce ? 1 : 0.35;
      cx += (tx - cx) * k;
      cy += (ty - cy) * k;
      if (ref.current) ref.current.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.documentElement.classList.remove("v2-has-cursor");
    };
  }, []);

  if (!enabled) return null;
  return (
    <div ref={ref} className="v2-cursor" aria-hidden>
      <span className="v2-cursor__x" />
      <span className="v2-cursor__y" />
      <span className="v2-cursor__u">_</span>
      <span className="v2-cursor__l">[</span>
      <span className="v2-cursor__r">]</span>
    </div>
  );
}

/** Pulls elements marked [data-magnetic] toward the pointer. */
export function MagneticButtons() {
  useEffect(() => {
    if (!hasFinePointer() || prefersReducedMotion()) return;
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest("[data-magnetic]") as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.style.transition = "transform .1s linear";
      el.style.transform = `translate(${dx * 0.25}px, ${dy * 0.35}px)`;
    };
    const onOut = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest("[data-magnetic]") as HTMLElement | null;
      if (!el || el.contains(e.relatedTarget as Node | null)) return;
      el.style.transition = "transform .5s cubic-bezier(.2,.9,.2,1.3)";
      el.style.transform = "";
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onOut);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
    };
  }, []);
  return null;
}

/** 0..1 progress of an element scrolling through the viewport (for sticky sections). */
export function useScrollProgress<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      const el = ref.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const total = r.height - window.innerHeight;
        const v = total <= 0 ? (r.top < 0 ? 1 : 0) : Math.min(1, Math.max(0, -r.top / total));
        setP((old) => (Math.abs(old - v) > 0.001 ? v : old));
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, []);
  return [ref, p] as const;
}

/** Smoothed scroll velocity (px/frame), shared by marquees. */
const velocity = { v: 0, started: false };
export function getScrollVelocity() {
  if (!velocity.started && typeof window !== "undefined") {
    velocity.started = true;
    let last = window.scrollY;
    const loop = () => {
      const d = window.scrollY - last;
      last = window.scrollY;
      velocity.v += (d - velocity.v) * 0.12;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  return velocity.v;
}

/** True when the element is near the viewport; used to pause canvases offscreen. */
export function useInView<T extends HTMLElement>(margin = "80px") {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver((es) => setInView(es.some((e) => e.isIntersecting)), {
      rootMargin: margin,
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [margin]);
  return [ref, inView] as const;
}
