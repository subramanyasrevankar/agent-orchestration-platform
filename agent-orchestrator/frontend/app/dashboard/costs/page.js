'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import {
  ArrowLeft,
  DollarSign,
  Coins,
  Layers,
  TrendingUp,
  PieChart,
  Compass,
  Search,
  Code2,
  FileText,
  Activity,
  Sparkles,
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const AGENT_CONFIG = {
  planner: { name: 'Planner Agent', color: '#8B5CF6', icon: Compass },
  research: { name: 'Research Agent', color: '#3B82F6', icon: Search },
  code: { name: 'Code Executor Agent', color: '#10B981', icon: Code2 },
  report: { name: 'Report Writer Agent', color: '#F59E0B', icon: FileText },
};

export default function CostsPage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeHoverAgent, setActiveHoverAgent] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.push('/login');
        return;
      }
      setSession(data.session);
      fetchSummary(data.session.access_token);
    });
  }, [router]);

  async function fetchSummary(token) {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/costs/summary`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || 'Could not load cost summary');
      } else {
        setSummary(data);
      }
    } catch (err) {
      setError('Failed to connect to backend server');
    } finally {
      setLoading(false);
    }
  }

  if (!session) return null;

  const totalTokens = summary?.total_tokens || 0;

  // Prepare Donut Chart data slices
  const agentEntries = summary ? Object.entries(summary.by_agent) : [];
  const slices = [];
  let cumulativeAngle = 0;

  agentEntries.forEach(([agent, data]) => {
    const percentage = totalTokens > 0 ? (data.tokens / totalTokens) * 100 : 0;
    const angle = (percentage / 100) * 360;
    slices.push({
      agent,
      tokens: data.tokens,
      cost: data.cost_usd,
      percentage,
      startAngle: cumulativeAngle,
      endAngle: cumulativeAngle + angle,
      color: AGENT_CONFIG[agent]?.color || '#6B7280',
    });
    cumulativeAngle += angle;
  });

  return (
    <div className="min-h-screen bg-[var(--bg,#0B0F17)] text-[var(--text,#F3F4F6)] px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header Navigation */}
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-[var(--text-muted,#9CA3AF)] hover:text-white transition px-3.5 py-1.5 rounded-lg border border-[var(--border,#1F2937)] hover:border-gray-600 bg-[var(--bg-elevated,#111827)]"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Link>
          <div className="flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <Sparkles className="w-3.5 h-3.5" /> Cost Intelligence Engine
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <PieChart className="w-6 h-6 text-indigo-400" /> Usage & Cost Analytics
          </h1>
          <p className="text-sm text-[var(--text-muted,#9CA3AF)] mt-1">
            Real-time token distribution and spending metrics aggregated across your orchestration runs.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-[var(--text-muted,#9CA3AF)] space-y-3">
            <Activity className="w-8 h-8 animate-spin text-indigo-400" />
            <p className="text-sm font-medium">Calculating agent consumption metrics...</p>
          </div>
        ) : (
          summary && (
            <>
              {/* Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  icon={Layers}
                  iconColor="text-purple-400"
                  iconBg="bg-purple-500/10 border-purple-500/20"
                  label="Total Tasks Executed"
                  value={summary.task_count.toLocaleString()}
                  subtext="Completed & active"
                />
                <StatCard
                  icon={Coins}
                  iconColor="text-amber-400"
                  iconBg="bg-amber-500/10 border-amber-500/20"
                  label="Total Tokens Consumed"
                  value={summary.total_tokens.toLocaleString()}
                  subtext="Prompt + Completion"
                />
                <StatCard
                  icon={DollarSign}
                  iconColor="text-emerald-400"
                  iconBg="bg-emerald-500/10 border-emerald-500/20"
                  label="Total Estimated Spend"
                  value={`$${summary.total_cost_usd.toFixed(4)}`}
                  subtext="Rate: $0.0002 / 1k tokens"
                />
                <StatCard
                  icon={TrendingUp}
                  iconColor="text-blue-400"
                  iconBg="bg-blue-500/10 border-blue-500/20"
                  label="Avg Tokens / Task"
                  value={
                    summary.task_count > 0
                      ? Math.round(summary.total_tokens / summary.task_count).toLocaleString()
                      : 0
                  }
                  subtext="Average efficiency"
                />
              </div>

              {/* Main Content Grid: Donut Chart + Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Donut Chart Visual Card */}
                <div className="lg:col-span-5 border border-[var(--border,#1F2937)] bg-[var(--bg-elevated,#111827)] rounded-2xl p-6 flex flex-col items-center justify-center relative shadow-lg">
                  <h3 className="text-xs uppercase tracking-widest text-[var(--text-muted,#9CA3AF)] font-mono self-start mb-4 flex items-center gap-2">
                    <PieChart className="w-4 h-4 text-indigo-400" /> Token Distribution
                  </h3>

                  {totalTokens === 0 ? (
                    <div className="py-16 text-center text-sm text-[var(--text-muted,#9CA3AF)]">
                      No agent token consumption recorded yet.
                    </div>
                  ) : (
                    <div className="relative w-56 h-56 flex items-center justify-center my-4">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                        {slices.map((slice, idx) => {
                          const strokeDasharray = `${(slice.percentage * 282.74) / 100} 282.74`;
                          const strokeDashoffset = -((slice.startAngle * 282.74) / 360);
                          const isHovered = activeHoverAgent === slice.agent;

                          return (
                            <circle
                              key={idx}
                              cx="50"
                              cy="50"
                              r="45"
                              fill="transparent"
                              stroke={slice.color}
                              strokeWidth={isHovered ? "12" : "9"}
                              strokeDasharray={strokeDasharray}
                              strokeDashoffset={strokeDashoffset}
                              className="transition-all duration-300 cursor-pointer hover:opacity-90"
                              onMouseEnter={() => setActiveHoverAgent(slice.agent)}
                              onMouseLeave={() => setActiveHoverAgent(null)}
                            />
                          );
                        })}
                      </svg>

                      {/* Donut Center Display */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                        <span className="text-xs text-[var(--text-muted,#9CA3AF)] font-mono uppercase">
                          {activeHoverAgent ? AGENT_CONFIG[activeHoverAgent]?.name : 'Total Tokens'}
                        </span>
                        <span className="text-xl font-bold font-mono text-white">
                          {activeHoverAgent
                            ? summary.by_agent[activeHoverAgent]?.tokens.toLocaleString()
                            : totalTokens.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-indigo-400 font-mono">
                          {activeHoverAgent
                            ? `$${summary.by_agent[activeHoverAgent]?.cost_usd.toFixed(4)}`
                            : `$${summary.total_cost_usd.toFixed(4)}`}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Dynamic Legend */}
                  <div className="w-full grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-[var(--border,#1F2937)] text-xs">
                    {slices.map((slice) => {
                      const cfg = AGENT_CONFIG[slice.agent] || { name: slice.agent, color: slice.color };
                      return (
                        <div
                          key={slice.agent}
                          className={`flex items-center gap-2 p-1.5 rounded-lg transition ${
                            activeHoverAgent === slice.agent ? 'bg-gray-800' : ''
                          }`}
                          onMouseEnter={() => setActiveHoverAgent(slice.agent)}
                          onMouseLeave={() => setActiveHoverAgent(null)}
                        >
                          <span
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ background: cfg.color }}
                          />
                          <span className="text-gray-300 truncate">{cfg.name}</span>
                          <span className="font-mono text-gray-400 ml-auto">{slice.percentage.toFixed(1)}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Detailed Agent Breakdown List */}
                <div className="lg:col-span-7 border border-[var(--border,#1F2937)] bg-[var(--bg-elevated,#111827)] rounded-2xl p-6 shadow-lg">
                  <h3 className="text-xs uppercase tracking-widest text-[var(--text-muted,#9CA3AF)] font-mono mb-6">
                    Agent-by-Agent Metrics
                  </h3>

                  {agentEntries.length === 0 ? (
                    <p className="text-sm text-[var(--text-muted,#9CA3AF)] py-8 text-center">
                      No agent usage data available yet. Run tasks to populate metrics.
                    </p>
                  ) : (
                    <div className="space-y-6">
                      {agentEntries.map(([agent, data]) => {
                        const cfg = AGENT_CONFIG[agent] || {
                          name: agent,
                          color: '#6B7280',
                          icon: Activity,
                        };
                        const AgentIcon = cfg.icon;
                        const pct = totalTokens > 0 ? (data.tokens / totalTokens) * 100 : 0;
                        const isHovered = activeHoverAgent === agent;

                        return (
                          <div
                            key={agent}
                            className={`p-4 rounded-xl border border-[var(--border,#1F2937)] transition-all ${
                              isHovered ? 'bg-gray-800/60 border-gray-600' : 'bg-[var(--bg,#0B0F17)]/60'
                            }`}
                            onMouseEnter={() => setActiveHoverAgent(agent)}
                            onMouseLeave={() => setActiveHoverAgent(null)}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="p-1.5 rounded-lg border flex items-center justify-center"
                                  style={{
                                    borderColor: `${cfg.color}40`,
                                    backgroundColor: `${cfg.color}15`,
                                    color: cfg.color,
                                  }}
                                >
                                  <AgentIcon className="w-4 h-4" />
                                </span>
                                <div>
                                  <h4 className="text-sm font-semibold text-white">{cfg.name}</h4>
                                  <p className="text-[10px] font-mono text-[var(--text-muted,#9CA3AF)]">
                                    Agent ID: {agent}
                                  </p>
                                </div>
                              </div>

                              <div className="text-right">
                                <div className="text-sm font-bold font-mono text-white">
                                  {data.tokens.toLocaleString()}{' '}
                                  <span className="text-xs font-normal text-gray-400">tokens</span>
                                </div>
                                <div className="text-xs font-mono text-emerald-400">
                                  ${data.cost_usd.toFixed(6)}
                                </div>
                              </div>
                            </div>

                            {/* Progress bar */}
                            <div className="mt-3">
                              <div className="flex justify-between text-[11px] font-mono text-gray-400 mb-1">
                                <span>Share of total tokens</span>
                                <span>{pct.toFixed(1)}%</span>
                              </div>
                              <div className="h-2.5 rounded-full bg-[var(--bg,#0B0F17)] overflow-hidden p-0.5 border border-gray-800">
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{ width: `${pct}%`, background: cfg.color }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, iconColor, iconBg, label, value, subtext }) {
  return (
    <div className="border border-[var(--border,#1F2937)] bg-[var(--bg-elevated,#111827)] rounded-2xl p-5 shadow-lg flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-[var(--text-muted,#9CA3AF)] font-medium">{label}</span>
        <span className={`p-2 rounded-xl border ${iconBg} ${iconColor}`}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <div>
        <p className="text-2xl font-bold font-mono text-white tracking-tight">{value}</p>
        <p className="text-[11px] text-[var(--text-muted,#9CA3AF)] mt-1 font-mono">{subtext}</p>
      </div>
    </div>
  );
}