import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { ResumeModal } from "@/components/resume-modal";
import { BootHero } from "@/components/v2/boot-hero";
import { ProjectsIDE } from "@/components/v2/projects-ide";
import { CareerGitLog } from "@/components/v2/career-gitlog";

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

function V2Page() {
  const [resumeOpen, setResumeOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground antialiased">
      <header className="fixed top-0 inset-x-0 z-50 backdrop-blur-xl bg-background/70 border-b border-border">
        <div className="mx-auto max-w-7xl px-6 md:px-10 h-14 flex items-center justify-between gap-4">
          <a href="#top" className="font-mono-tight text-sm whitespace-nowrap">
            <span className="text-primary">&gt;_</span> wns<span className="text-primary">.</span>
          </a>
          <nav className="hidden md:flex items-center gap-6 font-mono-tight text-xs text-muted-foreground">
            <a href="#work" className="hover:text-foreground">
              ./work
            </a>
            <a href="#career" className="hover:text-foreground">
              ./career
            </a>
            <Link to="/" className="hover:text-foreground">
              ./current-site
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main>
        <BootHero onOpenResume={() => setResumeOpen(true)} />
        <ProjectsIDE />
        <CareerGitLog />
        <section className="py-16 md:py-20">
          <div className="mx-auto max-w-7xl px-6 md:px-10 font-mono-tight text-xs text-muted-foreground">
            // prototype: hero, work and career sections only. the rest of the site will follow this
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
