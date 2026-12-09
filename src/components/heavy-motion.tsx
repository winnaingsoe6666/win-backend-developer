import { useEffect } from "react";

/**
 * Heavy motion layer for the home page (no markup changes needed):
 * - GSAP SplitText: hero name and section headings reveal character by character
 * - Hero content parallaxes and fades as you scroll away (ScrollTrigger scrub)
 * - Stat numbers count up
 * - Magnetic buttons in the hero
 * - 3D tilt on cards under the cursor
 * - Cursor spotlight that follows the mouse
 * Everything is skipped for reduced motion; pointer effects only on fine pointers.
 */
export function HeavyMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const cleanups: (() => void)[] = [];
    let alive = true;

    (async () => {
      const [{ gsap }, { ScrollTrigger }, { SplitText }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("gsap/SplitText"),
      ]);
      if (!alive) return;
      gsap.registerPlugin(ScrollTrigger, SplitText);
      await document.fonts?.ready;
      if (!alive) return;

      const ctx = gsap.context(() => {
        /* Hero name: characters rise and unblur */
        const h1 = document.querySelector<HTMLElement>("#top h1");
        if (h1) {
          const split = SplitText.create(h1, { type: "chars", mask: "chars" });
          gsap.from(split.chars, {
            yPercent: 110,
            rotate: 8,
            opacity: 0,
            duration: 1.1,
            ease: "expo.out",
            stagger: 0.035,
            delay: 0.15,
          });
        }

        /* Hero sub-lines and buttons cascade in */
        gsap.fromTo(
          "#top p, #top .grid > div > div:not(.grid) a, #top .grid > div > div:not(.grid) button",
          { y: 30, opacity: 0, transition: "none" },
          {
            y: 0,
            opacity: 1,
            clearProps: "transform,opacity,transition",
            duration: 0.9,
            ease: "power3.out",
            stagger: 0.06,
            delay: 0.45,
          },
        );

        /* Terminal card swings in */
        const term = document.querySelector<HTMLElement>("#top .lg\\:col-span-5");
        if (term) {
          gsap.fromTo(
            term,
            { rotateY: -25, rotateX: 10, x: 80, opacity: 0 },
            {
              rotateY: 0,
              rotateX: 0,
              x: 0,
              opacity: 1,
              clearProps: "transform,opacity",
              duration: 1.4,
              ease: "expo.out",
              delay: 0.5,
              transformPerspective: 1200,
            },
          );
        }

        /* Hero content parallax + fade while scrolling away */
        const heroInner = document.querySelector<HTMLElement>("#top > .relative");
        if (heroInner) {
          gsap.to(heroInner, {
            yPercent: -18,
            opacity: 0.15,
            scale: 0.96,
            ease: "none",
            scrollTrigger: { trigger: "#top", start: "top top", end: "bottom top", scrub: true },
          });
        }

        /* Section headings: words slide up from a mask as they enter */
        document.querySelectorAll<HTMLElement>("main section:not(#top) h2").forEach((h2) => {
          const split = SplitText.create(h2, { type: "words,chars", mask: "words" });
          gsap.from(split.words, {
            yPercent: 120,
            opacity: 0,
            duration: 1,
            ease: "expo.out",
            stagger: 0.06,
            scrollTrigger: { trigger: h2, start: "top 85%", once: true },
          });
        });

        /* Section labels slide in from the left */
        document.querySelectorAll<HTMLElement>("main section:not(#top) h2").forEach((h2) => {
          const label = h2.parentElement?.querySelector(":scope > div:first-child");
          if (!label || label === h2) return;
          gsap.fromTo(
            label,
            { x: -40, opacity: 0 },
            {
              x: 0,
              opacity: 1,
              clearProps: "transform,opacity",
              duration: 0.8,
              ease: "power3.out",
              scrollTrigger: { trigger: label, start: "top 90%", once: true },
            },
          );
        });

        /* Stat count-up (hero metric strip) */
        document.querySelectorAll<HTMLElement>("#top .grid-cols-2 .font-display").forEach((el) => {
          const text = el.textContent ?? "";
          const m = text.match(/[\d,]+/);
          if (!m) return;
          const target = Number(m[0].replace(/,/g, ""));
          const prefix = text.slice(0, m.index);
          const suffix = text.slice((m.index ?? 0) + m[0].length);
          const obj = { v: 0 };
          gsap.to(obj, {
            v: target,
            duration: 2,
            ease: "power2.out",
            delay: 0.8,
            onUpdate: () => {
              el.textContent = `${prefix}${Math.round(obj.v).toLocaleString("en-US")}${suffix}`;
            },
          });
        });
      });
      cleanups.push(() => ctx.revert());

      // Lenis drives scroll; keep ScrollTrigger in sync.
      const onScroll = () => ScrollTrigger.update();
      window.addEventListener("scroll", onScroll, { passive: true });
      cleanups.push(() => window.removeEventListener("scroll", onScroll));
      ScrollTrigger.refresh();
    })();

    if (fine) {
      /* Magnetic hero buttons */
      const magnets = Array.from(
        document.querySelectorAll<HTMLElement>("#top a.rounded-full, #top button.rounded-full"),
      );
      const onMagMove = (e: PointerEvent) => {
        const el = e.currentTarget as HTMLElement;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.style.transition = "transform .1s linear";
        el.style.transform = `translate(${dx * 0.3}px, ${dy * 0.4}px)`;
      };
      const onMagLeave = (e: PointerEvent) => {
        const el = e.currentTarget as HTMLElement;
        el.style.transition = "transform .6s cubic-bezier(.2,.9,.2,1.4)";
        el.style.transform = "";
      };
      magnets.forEach((el) => {
        el.addEventListener("pointermove", onMagMove);
        el.addEventListener("pointerleave", onMagLeave);
      });
      cleanups.push(() =>
        magnets.forEach((el) => {
          el.removeEventListener("pointermove", onMagMove);
          el.removeEventListener("pointerleave", onMagLeave);
        }),
      );

      /* 3D tilt on cards */
      const onTiltMove = (e: PointerEvent) => {
        const card = (e.target as HTMLElement | null)?.closest<HTMLElement>(
          "main section:not(#top) .rounded-2xl, main section:not(#top) .rounded-xl",
        );
        document.querySelectorAll<HTMLElement>("[data-tilting]").forEach((el) => {
          if (el !== card) {
            el.removeAttribute("data-tilting");
            el.style.transform = "";
          }
        });
        if (!card || card.offsetWidth < 160) return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.setAttribute("data-tilting", "");
        card.style.transition = "transform .15s ease-out";
        card.style.transform = `perspective(1000px) rotateX(${-py * 6}deg) rotateY(${px * 8}deg) translateZ(0)`;
        card.style.setProperty("--mx", `${(px + 0.5) * 100}%`);
        card.style.setProperty("--my", `${(py + 0.5) * 100}%`);
      };
      document.addEventListener("pointermove", onTiltMove, { passive: true });
      cleanups.push(() => document.removeEventListener("pointermove", onTiltMove));

      /* Cursor spotlight */
      const spot = document.createElement("div");
      spot.className = "cursor-spotlight";
      document.body.appendChild(spot);
      let sx = window.innerWidth / 2;
      let sy = window.innerHeight / 2;
      let tx = sx;
      let ty = sy;
      let raf = 0;
      const onSpot = (e: PointerEvent) => {
        tx = e.clientX;
        ty = e.clientY;
      };
      const loop = () => {
        sx += (tx - sx) * 0.12;
        sy += (ty - sy) * 0.12;
        spot.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      window.addEventListener("pointermove", onSpot, { passive: true });
      cleanups.push(() => {
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", onSpot);
        spot.remove();
      });
    }

    return () => {
      alive = false;
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return null;
}
