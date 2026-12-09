import { useEffect } from "react";

/**
 * Interaction layer for every UI element on the home page (no markup changes):
 * - Cards: cursor-following glow border, click ripple, chips inside do a wave on hover
 * - Buttons: light sweep on hover, ripple on click/tap, press-in scale
 * - Chips/tags: lift and glow on hover
 * - Lists: items nudge with an accent marker on hover
 * - Section labels and nav links: text scramble on hover
 * - Nav: scroll-spy highlights the current section with a sliding underline
 * Pointer-hover effects run on fine pointers; ripples also work on touch.
 */

const SCRAMBLE = "!<>-_\\/[]{}=+*^?#01";

function scramble(el: HTMLElement) {
  if (el.dataset.scrambling) return;
  const text = el.dataset.text ?? el.textContent ?? "";
  el.dataset.text = text;
  el.dataset.scrambling = "1";
  const len = text.length;
  let frame = 0;
  const total = 18;
  const tick = () => {
    frame += 1;
    const reveal = Math.floor((frame / total) * len);
    let out = "";
    for (let i = 0; i < len; i++) {
      const ch = text[i];
      out += i < reveal || ch === " " ? ch : SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)];
    }
    el.textContent = out;
    if (frame < total) requestAnimationFrame(tick);
    else {
      el.textContent = text;
      delete el.dataset.scrambling;
    }
  };
  requestAnimationFrame(tick);
}

function ripple(host: HTMLElement, x: number, y: number) {
  const r = host.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2;
  const s = document.createElement("span");
  s.className = "ix-ripple";
  s.style.width = s.style.height = `${size}px`;
  s.style.left = `${x - r.left - size / 2}px`;
  s.style.top = `${y - r.top - size / 2}px`;
  host.appendChild(s);
  s.addEventListener("animationend", () => s.remove());
}

export function Interactions() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cleanups: (() => void)[] = [];

    /* ---- tag elements ---- */
    const tag = () => {
      document
        .querySelectorAll<HTMLElement>(
          "main section:not(#top) .rounded-2xl, main section:not(#top) .rounded-xl",
        )
        .forEach((el) => {
          if (el.offsetWidth < 160) return;
          el.classList.add("ix-card");
          if (getComputedStyle(el).position === "static") el.style.position = "relative";
          el.querySelectorAll<HTMLElement>(".ix-chip").forEach((c, i) =>
            c.style.setProperty("--i", String(i)),
          );
        });
      document.querySelectorAll<HTMLElement>("main span, main div").forEach((el) => {
        const c = el.className;
        if (typeof c !== "string") return;
        if (
          /text-\[1[01]px\]/.test(c) &&
          /\brounded(-full)?\b/.test(c) &&
          /\bborder\b/.test(c) &&
          el.children.length === 0
        ) {
          el.classList.add("ix-chip");
        }
      });
      document
        .querySelectorAll<HTMLElement>("main section:not(#top) .ix-card")
        .forEach((card) =>
          card
            .querySelectorAll<HTMLElement>(".ix-chip")
            .forEach((c, i) => c.style.setProperty("--i", String(i))),
        );
      document
        .querySelectorAll<HTMLElement>("a.rounded-full, button.rounded-full, a.rounded-xl")
        .forEach((el) => {
          el.classList.add("ix-btn");
        });
      document
        .querySelectorAll<HTMLElement>("main section:not(#top) li")
        .forEach((el) => el.classList.add("ix-li"));
      document
        .querySelectorAll<HTMLElement>(
          'main section span[class*="tracking-[0.25em]"], header nav a',
        )
        .forEach((el) => el.classList.add("ix-scramble"));
    };
    tag();

    /* ---- ripple on cards and buttons ---- */
    const onDown = (e: PointerEvent) => {
      if (reduce) return;
      const host = (e.target as HTMLElement | null)?.closest<HTMLElement>(".ix-btn, .ix-card");
      if (host) ripple(host, e.clientX, e.clientY);
    };
    document.addEventListener("pointerdown", onDown);
    cleanups.push(() => document.removeEventListener("pointerdown", onDown));

    /* ---- cursor glow position on cards (works with the tilt layer) ---- */
    const onMove = (e: PointerEvent) => {
      const card = (e.target as HTMLElement | null)?.closest<HTMLElement>(".ix-card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--gx", `${e.clientX - r.left}px`);
      card.style.setProperty("--gy", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    cleanups.push(() => document.removeEventListener("pointermove", onMove));

    /* ---- scramble on hover ---- */
    if (!reduce) {
      const onOver = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(".ix-scramble");
        if (!el) return;
        // scramble the innermost text node holder
        const target =
          el.children.length === 0
            ? el
            : (Array.from(el.querySelectorAll<HTMLElement>("*")).find(
                (c) => c.children.length === 0 && (c.textContent ?? "").trim().length > 1,
              ) ?? null);
        if (target) scramble(target);
      };
      document.addEventListener("pointerover", onOver);
      cleanups.push(() => document.removeEventListener("pointerover", onOver));
    }

    /* ---- scroll-spy nav ---- */
    const links = Array.from(
      document.querySelectorAll<HTMLAnchorElement>('header nav a[href^="#"]'),
    );
    const ids = links.map((a) => a.getAttribute("href")!.slice(1));
    const spy = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const id = en.target.id;
          links.forEach((a) =>
            a.classList.toggle("is-active", a.getAttribute("href") === `#${id}`),
          );
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    ids.forEach((id) => {
      const s = document.getElementById(id);
      if (s) spy.observe(s);
    });
    cleanups.push(() => spy.disconnect());

    return () => cleanups.forEach((fn) => fn());
  }, []);

  return null;
}
