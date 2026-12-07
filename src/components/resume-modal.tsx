import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { FileText, Download, ExternalLink, Bot, Landmark, CheckCircle2 } from "lucide-react";

export interface ResumeOption {
  id: "ai" | "backend";
  title: string;
  badge: string;
  badgeColor: string;
  icon: typeof Bot;
  filename: string;
  size: string;
  headline: string;
  summary: string;
  highlights: string[];
  primaryStack: string[];
}

const RESUMES: ResumeOption[] = [
  {
    id: "backend",
    title: "Senior Software Engineer",
    badge: "Backend · Full-Stack · AI-Assisted",
    badgeColor: "border-primary/40 bg-primary/10 text-primary",
    icon: Landmark,
    filename: "WinNaingSoe_Resume.pdf",
    size: "103 KB",
    headline:
      "Java · Spring Boot · Apache Fineract · Angular / React · PostgreSQL / Oracle · Claude Code",
    summary:
      "One resume for backend, full-stack, core banking (Fineract) and AI-assisted engineering roles — 6+ years of production experience.",
    highlights: [
      "Delivered Apache Fineract / Mifos platforms to production for 3 Myanmar microfinance institutions",
      "Zero-downtime blue-green deployments, Spring Batch financial processing, 5,000+ concurrent users",
      "5 years at Daiwa Institute of Research Group for Japanese clients; 2 President's Awards",
      "AI-first with Claude Code, MCP & subagents — 10 Anthropic courses + DataCamp AI Engineer cert",
    ],
    primaryStack: [
      "Java (8/11/17/21)",
      "Spring Boot 3",
      "Apache Fineract",
      "Angular / React",
      "PostgreSQL / Oracle",
      "Docker & AWS",
      "Claude Code & MCP",
    ],
  },
];

interface ResumeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultVersion?: "ai" | "backend";
}

export function ResumeModal({ open, onOpenChange, defaultVersion = "ai" }: ResumeModalProps) {
  const [selectedTab, setSelectedTab] = useState<"ai" | "backend">(defaultVersion);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-background border-border sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-6 md:p-8 pb-4 border-b border-border bg-card/30">
          <div className="flex items-center gap-2 font-mono-tight text-[11px] uppercase tracking-widest text-primary mb-2">
            <span>/ 2026 Resume</span>
          </div>
          <DialogTitle className="font-display text-2xl md:text-3xl text-foreground">
            Resume for Hiring Teams
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm text-muted-foreground leading-relaxed">
            One up-to-date resume covering{" "}
            <span className="text-foreground font-medium">
              backend, full-stack, core banking (Fineract) and AI-assisted engineering
            </span>{" "}
            roles.
          </DialogDescription>

          {/* Quick Tab Switcher for mobile / compact screens */}
          <div
            className={`mt-5 p-1 rounded-xl bg-muted/60 border border-border/60 max-w-md ${
              RESUMES.length > 1 ? "flex" : "hidden"
            }`}
          >
            {RESUMES.map((r) => {
              const Icon = r.icon;
              const isActive = selectedTab === r.id;
              return (
                <button
                  key={r.id}
                  onClick={() => setSelectedTab(r.id)}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-mono-tight transition-all cursor-pointer ${
                    isActive
                      ? "bg-background text-foreground shadow-xs font-medium border border-border/80"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span className="truncate">{r.id === "ai" ? "AI-Assisted" : "Core Backend"}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 md:p-8 overflow-y-auto space-y-6">
          <div
            className={`grid gap-6 ${RESUMES.length > 1 ? "md:grid-cols-2" : "max-w-xl mx-auto w-full"}`}
          >
            {RESUMES.map((r) => {
              const Icon = r.icon;
              const isHighlighted = RESUMES.length === 1 || selectedTab === r.id;
              return (
                <div
                  key={r.id}
                  onClick={() => setSelectedTab(r.id)}
                  className={`group relative rounded-2xl border p-6 flex flex-col justify-between transition-all cursor-pointer ${
                    isHighlighted
                      ? "border-primary/60 bg-card shadow-lg ring-1 ring-primary/20"
                      : "border-border bg-card/40 hover:border-border/80 hover:bg-card/70 opacity-90 hover:opacity-100"
                  }`}
                >
                  <div>
                    {/* Badge row */}
                    <div className="flex items-center justify-between mb-4">
                      <span
                        className={`text-[10px] font-mono-tight uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${r.badgeColor}`}
                      >
                        {r.badge}
                      </span>
                      <span className="font-mono-tight text-[11px] text-muted-foreground">
                        {r.size} PDF
                      </span>
                    </div>

                    <div className="flex items-center gap-3 mb-2">
                      <div className="size-9 rounded-xl border border-border bg-background flex items-center justify-center text-primary shrink-0">
                        <Icon className="size-4" />
                      </div>
                      <h3 className="font-display text-lg text-foreground leading-tight">
                        {r.title}
                      </h3>
                    </div>

                    <p className="font-mono-tight text-xs text-primary/90 mt-1 mb-3">
                      {r.headline}
                    </p>

                    <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                      {r.summary}
                    </p>

                    {/* Highlights */}
                    <div className="space-y-2 pt-3 border-t border-border/60">
                      <div className="font-mono-tight text-[10px] uppercase tracking-wider text-muted-foreground">
                        Key Proof Points:
                      </div>
                      <ul className="space-y-1.5 text-xs text-foreground/90">
                        {r.highlights.map((h, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="size-3.5 text-primary mt-0.5 shrink-0" />
                            <span className="leading-snug">{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Stack */}
                    <div className="mt-4 pt-3 border-t border-border/60 flex flex-wrap gap-1">
                      {r.primaryStack.map((s) => (
                        <span
                          key={s}
                          className="text-[9px] font-mono-tight px-2 py-0.5 rounded border border-border/70 bg-background/60 text-muted-foreground"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-6 pt-4 border-t border-border flex items-center gap-2">
                    <a
                      href={`/${r.filename}`}
                      download={r.filename}
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-3.5 py-2.5 text-xs font-mono-tight uppercase tracking-wider text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all"
                    >
                      <Download className="size-3.5" />
                      Download
                    </a>
                    <a
                      href={`/${r.filename}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2.5 text-xs font-mono-tight uppercase tracking-wider text-muted-foreground hover:text-foreground hover:border-primary/50 transition-all"
                      title="Preview in new tab"
                    >
                      <ExternalLink className="size-3.5" />
                      Preview
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Notice footer */}
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono-tight text-xs">
            <div className="flex items-center gap-2 text-foreground/80">
              <FileText className="size-4 text-primary shrink-0" />
              <span>Need a combined or custom ATS-formatted CV for specific roles?</span>
            </div>
            <a
              href="mailto:winnaingsoe6666@gmail.com?subject=Custom%20Resume%20Inquiry%20-%20Win%20Naing%20Soe"
              className="text-primary hover:underline uppercase tracking-wider text-[11px]"
            >
              Contact Direct →
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
