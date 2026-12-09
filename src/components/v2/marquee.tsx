import { useEffect, useRef } from "react";
import { getScrollVelocity, prefersReducedMotion, useInView } from "./motion";

/** One row that loops horizontally; speed and skew follow scroll velocity. */
function Row({
  text,
  className,
  direction,
}: {
  text: string;
  className: string;
  direction: 1 | -1;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [wrapRef, inView] = useInView<HTMLDivElement>("120px");

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !inView) return;
    if (prefersReducedMotion()) return;
    let x = 0;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 16.7, 3);
      last = now;
      const v = getScrollVelocity();
      const unit = (track.firstElementChild as HTMLElement | null)?.offsetWidth ?? 1;
      x -= (0.6 + Math.abs(v) * 0.35) * dt * direction;
      if (direction === 1 && x <= -unit) x += unit;
      if (direction === -1 && x >= 0) x -= unit;
      const skew = Math.max(-8, Math.min(8, v * 0.25));
      track.style.transform = `translate3d(${x}px,0,0) skewX(${-skew}deg)`;
      raf = requestAnimationFrame(loop);
    };
    if (direction === -1) {
      x = -((track.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0);
    }
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [inView, direction]);

  return (
    <div ref={wrapRef} className="overflow-hidden whitespace-nowrap">
      <div ref={trackRef} className={`inline-flex will-change-transform ${className}`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className="pr-8">
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}

const A = "correct. secure. idempotent. tested. observable. shipped. ";
const B =
  "java. spring boot. apache fineract. angular. react. postgresql. oracle. docker. aws. claude code. mcp. ";

export function Marquee() {
  return (
    <section aria-hidden className="border-b border-border py-6 md:py-8 space-y-2 select-none">
      <Row
        text={A}
        direction={1}
        className="font-mono-tight font-bold text-4xl md:text-7xl tracking-tight text-foreground"
      />
      <Row
        text={B}
        direction={-1}
        className="font-mono-tight text-sm md:text-lg text-muted-foreground"
      />
    </section>
  );
}
