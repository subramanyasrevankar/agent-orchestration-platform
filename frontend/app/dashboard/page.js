'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import {
  Plus,
  History,
  Coins,
  LogOut,
  Play,
  CheckCircle2,
  Clock,
  AlertCircle,
  Activity,
  Compass,
  Search,
  Code2,
  FileText,
  ChevronRight,
  Sparkles,
  Bot,
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const AGENT_CONFIG = {
  Research: { color: 'var(--agent-research, #3B82F6)', icon: Search, label: 'Research' },
  Code: { color: 'var(--agent-code, #10B981)', icon: Code2, label: 'Code' },
  Report: { color: 'var(--agent-report, #F59E0B)', icon: FileText, label: 'Report' },
  Planner: { color: 'var(--agent-planner, #8B5CF6)', icon: Compass, label: 'Planner' },
};

function parseFinding(finding) {
  const match = finding.match(/^\[(\w+)\]\s*([\s\S]*)/);
  if (!match) return { agent: 'Agent', text: finding };
  return { agent: match[1], text: match[2] };
}

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [goal, setGoal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [task, setTask] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState('');

  // 1. Authenticate user
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.push('/login');
      } else {
        setSession(data.session);
        fetchHistory(data.session.access_token);
      }
    });
  }, [router]);

  // 2. Fetch Task History
  async function fetchHistory(token) {
    setLoadingHistory(true);
    try {
      const res = await fetch(`${API_URL}/tasks/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data || []);
        // Automatically select the most recent task if no task is currently loaded
        if (data && data.length > 0 && !task) {
          loadTaskDetails(data[0].id, token);
        }
      }
    } catch (err) {
      console.error('Failed to load history:', err);
    } finally {
      setLoadingHistory(false);
    }
  }

  // 3. Load full details for a single selected task
  async function loadTaskDetails(taskId, token = session?.access_token) {
    if (!token || !taskId) return;
    try {
      const res = await fetch(`${API_URL}/tasks/${taskId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setTask(data);
      }
    } catch (err) {
      console.error('Failed to load task details:', err);
    }
  }

  // 4. Polling for current task if running or awaiting approval
  useEffect(() => {
    if (!task?.task_id || task.status === 'completed' || task.status === 'failed') return;
    if (!session?.access_token) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/tasks/${task.task_id}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setTask((prev) => ({ ...prev, ...data }));
          // Update status in history list as well
          setHistory((prevHistory) =>
            prevHistory.map((item) =>
              item.id === data.task_id ? { ...item, status: data.status } : item
            )
          );
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [task?.task_id, task?.status, session]);

  // 5. Submit new goal task
  async function handleSubmit(e) {
    e.preventDefault();
    if (!goal.trim()) return;
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch(`${API_URL}/tasks/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ goal }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.detail || 'Something went wrong while creating task');
        setSubmitting(false);
        return;
      }

      const newTask = {
        task_id: data.task_id,
        goal,
        status: data.status || 'running',
        findings: [],
      };

      setTask(newTask);
      setGoal('');
      // Refresh history list
      fetchHistory(session.access_token);
    } catch (err) {
      setError('Network error: Unable to submit task to backend');
    } finally {
      setSubmitting(false);
    }
  }

  // 6. Handle approval/rejection
  async function handleApproval(decision) {
    if (!task?.task_id) return;
    setError('');

    try {
      const res = await fetch(`${API_URL}/tasks/${task.task_id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ decision }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(`Approval action failed: ${data.detail || 'Unknown error'}`);
        return;
      }

      setTask((prev) => ({ ...prev, status: 'running', pending_approval: null }));
    } catch (err) {
      setError('Failed to send approval decision');
    }
  }

  // 7. Logout
  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (!session) return null;

  return (
    <div className="min-h-screen bg-[var(--bg,#0B0F17)] text-[var(--text,#F3F4F6)] flex flex-col md:flex-row">
      {/* Sidebar Task/Chat History */}
      <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-[var(--border,#1F2937)] bg-[var(--bg-elevated,#111827)] flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-[var(--border,#1F2937)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-indigo-400" />
            <span className="font-semibold text-sm tracking-wide text-white">Agent Orchestrator</span>
          </div>
          <button
            onClick={() => {
              setTask(null);
              setGoal('');
            }}
            className="flex items-center gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-3 py-1.5 rounded-lg transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> New Task
          </button>
        </div>

        <div className="p-3 border-b border-[var(--border,#1F2937)] flex items-center justify-between text-xs text-[var(--text-muted,#9CA3AF)]">
          <span className="flex items-center gap-1.5 uppercase font-mono tracking-wider font-semibold">
            <History className="w-3.5 h-3.5 text-indigo-400" /> Task History
          </span>
          <span className="px-2 py-0.5 rounded-full bg-gray-800 font-mono text-[10px] text-gray-300">
            {history.length}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-[400px] md:max-h-none">
          {loadingHistory ? (
            <div className="p-4 text-center text-xs text-[var(--text-muted,#9CA3AF)] flex items-center justify-center gap-2">
              <Activity className="w-4 h-4 animate-spin text-indigo-400" /> Loading history...
            </div>
          ) : history.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--text-muted,#9CA3AF)] space-y-1">
              <p className="font-medium">No previous tasks</p>
              <p className="text-[11px] text-gray-500">Run a goal to start building your history.</p>
            </div>
          ) : (
            history.map((item) => {
              const isSelected = task?.task_id === item.id || task?.id === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => loadTaskDetails(item.id)}
                  className={`w-full text-left p-3 rounded-xl transition flex flex-col gap-1 border ${
                    isSelected
                      ? 'bg-indigo-950/40 border-indigo-500/50 text-white shadow-sm'
                      : 'border-transparent hover:bg-gray-800/50 text-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-indigo-400">
                      #{item.id.slice(0, 8)}
                    </span>
                    <MiniStatusBadge status={item.status} />
                  </div>
                  <p className="text-xs font-medium line-clamp-2 leading-relaxed">
                    {item.goal}
                  </p>
                  <span className="text-[10px] text-gray-500 font-mono mt-1">
                    {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Recent'}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* User Footer Navigation */}
        <div className="p-3 border-t border-[var(--border,#1F2937)] bg-[var(--bg,#0B0F17)]/50 flex items-center justify-between text-xs">
          <Link
            href="/dashboard/costs"
            className="flex items-center gap-1.5 text-gray-300 hover:text-white transition px-2.5 py-1.5 rounded-lg hover:bg-gray-800"
          >
            <Coins className="w-4 h-4 text-amber-400" /> Cost Dashboard
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-gray-400 hover:text-red-400 transition px-2.5 py-1.5 rounded-lg hover:bg-gray-800"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main Workspace View */}
      <main className="flex-1 p-6 md:p-10 max-w-4xl mx-auto w-full space-y-8">
        {/* Goal Input Area */}
        <div className="border border-[var(--border,#1F2937)] bg-[var(--bg-elevated,#111827)] rounded-2xl p-6 shadow-xl">
          <form onSubmit={handleSubmit}>
            <label className="block text-xs uppercase font-mono tracking-wider font-semibold text-[var(--text-muted,#9CA3AF)] mb-2 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" /> What do you want to accomplish?
            </label>
            <textarea
              required
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              rows={3}
              placeholder="e.g., Research current Bitcoin prices, compute value of 0.5 BTC, and write a summary report"
              className="w-full px-4 py-3 rounded-xl bg-[var(--bg,#0B0F17)] border border-[var(--border,#1F2937)] focus:outline-none focus:border-indigo-500 text-white resize-none placeholder:text-gray-600 text-sm leading-relaxed"
            />
            <div className="flex items-center justify-between mt-3">
              <span className="text-xs text-gray-500">
                Multi-agent graph handles research, coding & report writing.
              </span>
              <button
                type="submit"
                disabled={submitting || !goal.trim()}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition disabled:opacity-50 shadow-md"
              >
                {submitting ? (
                  <>
                    <Activity className="w-4 h-4 animate-spin" /> Submitting...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-white" /> Execute Plan
                  </>
                )}
              </button>
            </div>
            {error && !task && (
              <p className="mt-3 text-xs text-red-400 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> {error}
              </p>
            )}
          </form>
        </div>

        {/* Selected Task Details Display */}
        {!task ? (
          <div className="border border-dashed border-[var(--border,#1F2937)] rounded-2xl p-12 text-center bg-[var(--bg-elevated,#111827)]/40">
            <Bot className="w-10 h-10 text-indigo-400/50 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-300">No active task selected</p>
            <p className="text-xs text-[var(--text-muted,#9CA3AF)] mt-1">
              Select a task from your history sidebar on the left, or enter a goal above.
            </p>
          </div>
        ) : (
          <div className="border border-[var(--border,#1F2937)] bg-[var(--bg-elevated,#111827)] rounded-2xl overflow-hidden shadow-xl">
            {/* Task Card Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border,#1F2937)] bg-[var(--bg,#0B0F17)]/40">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-md border border-indigo-500/20">
                  ID: {(task.task_id || task.id)?.slice(0, 8)}
                </span>
                {(task.task_id || task.id) && (
                  <Link
                    href={`/dashboard/trace/${task.task_id || task.id}`}
                    className="text-xs text-indigo-300 hover:text-indigo-200 underline flex items-center gap-1 transition"
                  >
                    View full trace <ChevronRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
              <StatusBadge status={task.status} />
            </div>

            <div className="p-6 space-y-6">
              <div>
                <span className="text-[10px] uppercase font-mono text-[var(--text-muted,#9CA3AF)] block mb-1">
                  Goal Prompt
                </span>
                <h2 className="text-base font-semibold text-white leading-snug">{task.goal}</h2>
              </div>

              {/* Approval Gate Banner */}
              {task.status === 'awaiting_approval' && task.pending_approval && (
                <div className="p-5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-200 space-y-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-amber-400" />
                    <h3 className="text-sm font-semibold">Human Approval Required</h3>
                  </div>
                  <p className="text-xs text-amber-300/90 leading-relaxed">
                    {task.pending_approval.instruction || 'An agent requires permission before executing this code step.'}
                  </p>
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={() => handleApproval('approve')}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition shadow"
                    >
                      Approve Execution
                    </button>
                    <button
                      onClick={() => handleApproval('reject')}
                      className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 border border-gray-600 text-xs font-semibold text-gray-300 transition"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Agent Findings */}
              {task.findings?.length > 0 && (
                <div className="space-y-4">
                  <span className="text-[10px] uppercase font-mono text-[var(--text-muted,#9CA3AF)] block">
                    Intermediate Agent Outputs
                  </span>
                  <div className="space-y-3">
                    {task.findings.map((f, i) => {
                      const { agent, text } = parseFinding(f);
                      const config = AGENT_CONFIG[agent] || {
                        color: 'var(--text-muted)',
                        icon: Bot,
                        label: agent,
                      };
                      const AgentIcon = config.icon;
                      return (
                        <div
                          key={i}
                          className="border-l-2 pl-4 py-1.5 space-y-1 bg-[var(--bg,#0B0F17)]/50 p-3 rounded-r-xl"
                          style={{ borderColor: config.color }}
                        >
                          <div className="flex items-center gap-2">
                            <AgentIcon className="w-3.5 h-3.5" style={{ color: config.color }} />
                            <span
                              className="font-mono text-[11px] font-bold uppercase tracking-wider"
                              style={{ color: config.color }}
                            >
                              {agent}
                            </span>
                          </div>
                          <p className="text-xs text-gray-300 whitespace-pre-wrap leading-relaxed">
                            {text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Running Spinner */}
              {task.status === 'running' && !task.pending_approval && (
                <div className="flex items-center gap-2 text-xs text-indigo-400 font-mono py-2">
                  <Activity className="w-4 h-4 animate-spin" />
                  <span>Agent graph working on your goal...</span>
                </div>
              )}

              {/* Final Report */}
              {task.final_report && (
                <div className="pt-6 border-t border-[var(--border,#1F2937)] space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="font-mono text-xs uppercase tracking-wider font-bold">
                      Final Report
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">{task.final_report.title}</h3>
                  <div className="p-4 rounded-xl bg-[var(--bg,#0B0F17)] border border-[var(--border,#1F2937)] text-xs text-gray-200 leading-relaxed whitespace-pre-wrap">
                    {task.final_report.content}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function StatusBadge({ status }) {
  const configs = {
    running: { label: 'Running', color: 'text-blue-400 border-blue-500/40 bg-blue-500/10' },
    awaiting_approval: { label: 'Approval Needed', color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' },
    completed: { label: 'Completed', color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' },
    failed: { label: 'Failed', color: 'text-red-400 border-red-500/40 bg-red-500/10' },
  };
  const cfg = configs[status] || { label: status?.replace('_', ' '), color: 'text-gray-400 border-gray-700 bg-gray-800' };

  return (
    <span className={`font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full border ${cfg.color}`}>
      {cfg.label}
    </span>
  );
}

function MiniStatusBadge({ status }) {
  const colors = {
    running: 'bg-blue-400',
    awaiting_approval: 'bg-amber-400 animate-pulse',
    completed: 'bg-emerald-400',
    failed: 'bg-red-400',
  };
  return (
    <span
      className={`w-2 h-2 rounded-full inline-block ${colors[status] || 'bg-gray-500'}`}
      title={status}
    />
  );
}