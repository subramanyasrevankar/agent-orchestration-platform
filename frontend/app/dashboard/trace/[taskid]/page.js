'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { 
  ArrowLeft, 
  Activity, 
  Bot, 
  Compass, 
  Search, 
  Code2, 
  FileText, 
  Cpu, 
  Coins, 
  Clock, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const AGENT_CONFIG = {
  planner: { color: 'var(--agent-planner, #8B5CF6)', icon: Compass, label: 'Planner Agent' },
  research: { color: 'var(--agent-research, #3B82F6)', icon: Search, label: 'Research Agent' },
  code: { color: 'var(--agent-code, #10B981)', icon: Code2, label: 'Code Execution Agent' },
  report: { color: 'var(--agent-report, #F59E0B)', icon: FileText, label: 'Report Agent' },
};

export default function TracePage() {
  const params = useParams();
  const taskId = params?.taskid || params?.taskId;
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [trace, setTrace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.push('/login');
        return;
      }
      setSession(data.session);
      if (taskId) {
        fetchTrace(taskId, data.session.access_token);
      }
    });
  }, [taskId]);

  async function fetchTrace(id, token) {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/tasks/${id}/trace`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || 'Could not load execution trace');
      } else {
        setTrace(data);
      }
    } catch (err) {
      setError('Failed to connect to backend server');
    } finally {
      setLoading(false);
    }
  }

  if (!session) return null;

  const totalTokens = trace?.trace?.reduce((acc, step) => acc + (step.tokens_used || 0), 0) || 0;

  return (
    <div className="min-h-screen bg-[var(--bg,#0B0F17)] text-[var(--text,#F3F4F6)] px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm text-[var(--text-muted,#9CA3AF)] hover:text-white transition mb-6 px-3 py-1.5 rounded-lg border border-[var(--border,#1F2937)] hover:border-gray-600 bg-[var(--bg-elevated,#111827)]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>

        {error && (
          <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 flex items-center gap-3 mb-6">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-[var(--text-muted,#9CA3AF)] space-y-3">
            <Activity className="w-8 h-8 animate-spin text-indigo-400" />
            <p className="text-sm font-medium">Loading execution trace...</p>
          </div>
        )}

        {trace && (
          <>
            <div className="border border-[var(--border,#1F2937)] bg-[var(--bg-elevated,#111827)] rounded-2xl p-6 mb-8 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border,#1F2937)] pb-4 mb-4">
                <div className="flex items-center gap-3">
                  <span className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                    <Activity className="w-5 h-5" />
                  </span>
                  <div>
                    <h1 className="text-xs uppercase tracking-widest text-[var(--text-muted,#9CA3AF)] font-mono">
                      Execution Trace
                    </h1>
                    <p className="text-xs font-mono text-indigo-300">ID: {taskId}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-indigo-500/30 bg-indigo-500/10 text-indigo-300">
                    <Coins className="w-3.5 h-3.5" />
                    {totalTokens.toLocaleString()} tokens
                  </span>
                  <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 capitalize">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {trace.status?.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-xs text-[var(--text-muted,#9CA3AF)] uppercase tracking-wider block mb-1">Goal</span>
                <p className="text-lg font-medium text-white leading-snug">{trace.goal}</p>
              </div>
            </div>

            <div className="space-y-6 relative before:absolute before:left-5 before:top-4 before:bottom-4 before:w-0.5 before:bg-[var(--border,#1F2937)]">
              {trace.trace.map((step, i) => {
                const config = AGENT_CONFIG[step.agent_name] || {
                  color: '#9CA3AF',
                  icon: Bot,
                  label: step.agent_name,
                };
                const AgentIcon = config.icon;

                return (
                  <div key={step.id || i} className="relative pl-12">
                    <div
                      className="absolute left-2.5 top-3.5 -translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center border-2 border-[var(--bg,#0B0F17)] shadow-lg z-10"
                      style={{ background: config.color }}
                    >
                      <AgentIcon className="w-3 h-3 text-white" />
                    </div>

                    <div className="border border-[var(--border,#1F2937)] bg-[var(--bg-elevated,#111827)] rounded-xl p-5 shadow-md hover:border-gray-700 transition">
                      <div className="flex items-center justify-between mb-3 border-b border-[var(--border,#1F2937)]/60 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="font-mono text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded border"
                            style={{
                              color: config.color,
                              borderColor: `${config.color}40`,
                              backgroundColor: `${config.color}15`,
                            }}
                          >
                            {step.agent_name}
                          </span>
                          <span className="text-xs text-[var(--text-muted,#9CA3AF)] font-mono">
                            Step #{i + 1}
                          </span>
                        </div>

                        {step.tokens_used > 0 && (
                          <span className="text-xs text-[var(--text-muted,#9CA3AF)] font-mono flex items-center gap-1">
                            <Coins className="w-3 h-3 text-amber-400" />
                            {step.tokens_used.toLocaleString()} tokens
                          </span>
                        )}
                      </div>

                      <div className="space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-muted,#9CA3AF)] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <Cpu className="w-3.5 h-3.5 text-indigo-400" /> Step Input
                          </p>
                          <div className="p-3 rounded-lg bg-[var(--bg,#0B0F17)] border border-[var(--border,#1F2937)] text-xs font-mono text-gray-300 whitespace-pre-wrap leading-relaxed">
                            {step.step_input}
                          </div>
                        </div>

                        <div>
                          <p className="text-xs font-semibold text-[var(--text-muted,#9CA3AF)] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Step Output
                          </p>
                          <div className="p-3 rounded-lg bg-[var(--bg,#0B0F17)] border border-[var(--border,#1F2937)] text-xs font-mono text-gray-300 whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto">
                            {step.step_output}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}