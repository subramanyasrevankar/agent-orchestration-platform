'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';

export default function HomePage() {
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setChecking(false);
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <nav className="max-w-3xl mx-auto w-full px-4 py-6 flex justify-between items-center">
        <span className="font-mono-custom text-xs tracking-widest uppercase text-[var(--text-muted)]">
          Agent Orchestrator
        </span>
        <Link
          href="/login"
          className="text-sm px-3 py-1.5 rounded-md border border-[var(--border)] hover:bg-[var(--bg-elevated)] transition"
        >
          Sign in
        </Link>
      </nav>

      <main className="flex-1 flex items-center">
        <div className="max-w-3xl mx-auto w-full px-4">
          <p className="font-mono-custom text-xs tracking-widest uppercase text-[var(--agent-research)] mb-4">
            Multi-agent task execution
          </p>
          <h1 className="text-4xl md:text-5xl font-semibold leading-tight mb-6 max-w-xl">
            State a goal. Watch it get done.
          </h1>
          <p className="text-[var(--text-muted)] max-w-md mb-8 leading-relaxed">
            A planner agent breaks your goal into steps. Specialized agents research,
            write code, and report back — pausing for your approval before anything
            runs.
          </p>
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 rounded-md bg-[var(--status-running)] text-white font-medium hover:opacity-90 transition"
          >
            Get started
          </Link>

          <div className="mt-16 grid grid-cols-3 gap-4 max-w-lg font-mono-custom text-xs">
            <AgentTag color="var(--agent-research)" label="research" />
            <AgentTag color="var(--agent-code)" label="code" />
            <AgentTag color="var(--agent-report)" label="report" />
          </div>
        </div>
      </main>
    </div>
  );
}

function AgentTag({ color, label }) {
  return (
    <div
      className="border-l-2 pl-3 py-1 text-[var(--text-muted)]"
      style={{ borderColor: color }}
    >
      {label}
    </div>
  );
}