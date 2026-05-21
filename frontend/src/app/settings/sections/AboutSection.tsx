"use client";

import { ExternalLink, Bug, Heart } from "lucide-react";

export function AboutSection() {
  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">About</h2>
        <p className="text-sm text-[var(--muted-foreground)] font-body">Project information and credits</p>
      </div>

      {/* Project Info */}
      <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <h3 className="text-lg font-nav text-[var(--gold-bright)] tracking-wider">Natya Samhitha</h3>
        <p className="text-xs text-[var(--muted-foreground)] font-body">Version 1.0.0-beta</p>
        <p className="text-sm text-[var(--foreground)]/60 font-body leading-relaxed">
          An AI-powered scholarly assistant for exploring the Natya Shastra — the ancient Sanskrit
          treatise on classical Indian performing arts by Bharata Muni.
        </p>
      </div>

      {/* Links */}
      <div className="space-y-2">
        <a href="https://github.com/Alonzo-Spark/natyaSamhita" target="_blank" rel="noopener"
          className="flex items-center gap-3 p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]/70 hover:text-[var(--gold-bright)] hover:bg-[var(--accent)] transition-all"
        >
          <ExternalLink className="w-5 h-5" />
          <div>
            <p className="text-sm font-body font-medium">GitHub Repository</p>
            <p className="text-xs text-[var(--muted-foreground)]">View source code and contribute</p>
          </div>
        </a>
        <button 
          onClick={() => {
            if (typeof window !== "undefined") {
              window.dispatchEvent(new Event("toggle-report-bug-modal"));
            }
          }}
          className="w-full text-left flex items-center gap-3 p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]/70 hover:text-[var(--gold-bright)] hover:bg-[var(--accent)] transition-all"
        >
          <Bug className="w-5 h-5" />
          <div>
            <p className="text-sm font-body font-medium">Report a Bug</p>
            <p className="text-xs text-[var(--muted-foreground)]">Help us improve by reporting issues</p>
          </div>
        </button>
      </div>

      {/* Credits */}
      <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex items-center gap-2">
          <Heart className="w-4 h-4 text-red-400/60" />
          <h3 className="text-sm font-body font-semibold text-[var(--foreground)]/80">Credits & Acknowledgements</h3>
        </div>
        <ul className="text-xs text-[var(--muted-foreground)] font-body space-y-1.5 pl-6 list-disc">
          <li>Source texts from traditional Sanskrit manuscripts of the Natya Shastra</li>
          <li>RAG pipeline powered by OpenRouter AI models</li>
          <li>Vector embeddings stored in Supabase</li>
          <li>Built with Next.js, FastAPI, and modern web technologies</li>
        </ul>
      </div>
    </div>
  );
}
