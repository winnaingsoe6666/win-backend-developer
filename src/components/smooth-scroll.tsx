import { useEffect } from "react";

type LenisLike = {
  raf: (t: number) => void;
  scrollTo: (t: number | string | HTMLElement, o?: object) => void;
  destroy: () => void;
};

/**
 * Lenis smooth scrolling for the whole page, plus smooth in-page anchor links.
 * Skipped when the visitor prefers reduced motion or uses a touch device
 * (native scrolling feels better there).
 */
export function SmoothScroll() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (reduce || !fine) return;

    let lenis: LenisLike | null = null;
    let raf = 0;
    let alive = true;

    import("lenis").then(({ default: Lenis }) => {
      if (!alive) return;
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true }) as unknown as LenisLike;
      const loop = (t: number) => {
        lenis?.raf(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    });

    const onClick = (e: MouseEvent) => {
      if (!lenis) return;
      const a = (e.target as HTMLElement | null)?.closest(
        'a[href^="#"]',
      ) as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute("href") ?? "";
      if (href.length < 2) return;
      const target = href === "#top" ? 0 : document.querySelector<HTMLElement>(href);
      if (target === null) return;
      e.preventDefault();
      lenis.scrollTo(target, { duration: 1.2, offset: href === "#top" ? 0 : -64 });
      history.replaceState(null, "", href);
    };
    document.addEventListener("click", onClick);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      lenis?.destroy();
      document.removeEventListener("click", onClick);
    };
  }, []);

  return null;
}
