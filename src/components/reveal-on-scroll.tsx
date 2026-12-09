import { useEffect } from "react";

/**
 * Fades and lifts section content into view as it scrolls in.
 * Targets the first-level children of each section container (below the hero),
 * so no markup changes are needed. Skipped for reduced motion.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>("main section:not(#top) > div > *"),
    ).filter((el) => !el.classList.contains("absolute") && el.offsetHeight > 0);

    targets.forEach((el, i) => {
      el.classList.add("reveal");
      el.style.setProperty("--reveal-delay", `${(i % 4) * 70}ms`);
    });

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    targets.forEach((el) => io.observe(el));

    return () => {
      io.disconnect();
      targets.forEach((el) => el.classList.remove("reveal", "in"));
    };
  }, []);

  return null;
}
