import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { ResumeModal } from "@/components/resume-modal";
import { BootHero } from "@/components/v2/boot-hero";
import { Marquee } from "@/components/v2/marquee";
import { Principles } from "@/components/v2/principles";
import { ProjectsIDE } from "@/components/v2/projects-ide";
import { CareerGitLog } from "@/components/v2/career-gitlog";
import { MagneticButtons, SmoothScroll, TerminalCursor } from "@/components/v2/motion";

/* Redesign prototype. Not linked from the live site and not indexed. */
export const Route = createFileRoute("/v2")({
  head: () => ({
    meta: [
      { title: "Prototype — Win Naing Soe" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: V2Page,
});

const LINKS: [string, string][] = [
  ["./principles", "#principles"],
  ["./work", "#work"],
  ["./career", "#career"],
];

function Nav() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 border-b transition-colors duration-300 ${
        solid
          ? "bg-background/85 backdrop-blur-md border-border"
          : "bg-transparent border-transparent"
      }`}
    >
      <div className="mx-auto max-w-7xl px-6 md:px-10 h-14 flex items-center justify-between gap-4">
        <a href="#top" className="font-mono-tight font-bold text-base whitespace-nowrap">
          <span className="text-primary">&gt;_</span> wns<span className="text-primary">.</span>
        </a>
        <nav className="hidden md:flex items-center gap-6 font-mono-tight text-xs text-muted-foreground">
          {LINKS.map(([label, href]) => (
            <a key={href} href={href} className="hover:text-foreground transition-colors">
              {label}
            </a>
          ))}
          <Link to="/" className="hover:text-foreground transition-colors">
            ./current-site
          </Link>
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}

function V2Page() {
  const [resumeOpen, setResumeOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground antialiased overflow-x-clip">
      <SmoothScroll />
      <TerminalCursor />
      <MagneticButtons />
      <Nav />

      <main>
        <BootHero onOpenResume={() => setResumeOpen(true)} />
        <Marquee />
        <Principles />
        <ProjectsIDE />
        <CareerGitLog />
        <section className="py-16 md:py-20">
          <div className="mx-auto max-w-7xl px-6 md:px-10 font-mono-tight text-xs text-muted-foreground">
            // prototype: hero, principles, work and career. the rest of the site will follow this
            style if you like it.{" "}
            <Link to="/" className="text-primary hover:underline">
              back to the current site →
            </Link>
          </div>
        </section>
      </main>

      <ResumeModal open={resumeOpen} onOpenChange={setResumeOpen} />
    </div>
  );
}
