# Autonomous Software Incident Investigation & Resolution Platform

An upgraded multi-agent **Agent Orchestration Platform** built with **FastAPI**, **LangGraph**, **Celery + Redis**, **Supabase (PostgreSQL + Auth + pgvector)**, **Docker Sandbox**, and **Next.js**.

Users submit production incidents, upload logs/metrics/DB logs, and optionally connect a read-only GitHub repository. Ten specialized agents investigate in parallel via a dynamic DAG workflow, correlate evidence into ranked root-cause hypotheses, generate minimal unified diffs, validate fixes inside an isolated Docker sandbox, and pause for explicit human approval before finalizing the incident report.

---

## Architecture Overview

1. **Incident Manager Agent** (`backend/app/agents/incident_manager.py`): Extracts symptoms, affected services, and severity, and builds a dependency-aware DAG plan.
2. **Parallel Investigation Layer** (concurrent `Send` fan-out in `backend/app/agents/dag_engine.py`):
   - **Log Analysis Agent** (`log_analyzer.py` + `tools/log_parser.py`): Parses JSON/plain-text logs, handles malformed entries without fabricating data, groups errors, and detects spike buckets.
   - **Metrics Analysis Agent** (`metrics_analyzer.py` + `tools/metrics_stats.py`): Deterministic statistical analysis (mean, stddev, p95, z-score anomalies, baseline-vs-incident deltas).
   - **Database Investigation Agent** (`db_investigator.py`): Read-only analysis of slow queries, connection pool exhaustion, deadlocks, and timeouts (never executes SQL against production).
   - **Code Investigation Agent** (`code_investigator.py` + `tools/github_reader.py`): Read-only GitHub API / `code_ref` search returning file paths and line-level evidence.
3. **Root Cause Analysis Agent** (`rca_agent.py`): Correlates multi-modal findings with deterministic confidence scoring rules (`confirmed` requires `score >= 0.75`, `>= 2` corroborating modalities, and `0` contradictions).
4. **Fix Generation Agent** (`fix_generator.py`): Produces minimal unified Git diffs and side-effect notes without modifying the original repository.
5. **Validation Agent** (`validator.py` + `tools/docker_sandbox.py`): Executes validation in a hardened Docker container (`--user 65534:65534`, `--network=none`, `--read-only`, `--cap-drop=ALL`, CPU/memory limits, fail-closed if Docker is unavailable).
6. **Critic / Quality Evaluator Agent** (`critic.py`): Evaluates evidence sufficiency and validation results with bounded revision retries.
7. **Human-in-the-Loop Approval** (`human_approval_node` via LangGraph `interrupt()`): Pauses for explicit `approve` / `reject` / `request_revision`.
8. **Incident Report Agent** (`incident_report.py`): Generates structured and downloadable Markdown/JSON incident reports.

---

## Setup & Running Locally

### 1. Database Migrations (Supabase PostgreSQL + pgvector)
Run the SQL scripts in order in the Supabase SQL Editor (or via Alembic):
1. `backend/schema.sql` (existing `profiles`, `tasks`, `agent_logs` + RLS)
2. `backend/migrations/002_incident_platform.sql` (10 new incident tables + `pgvector` + RLS)
3. `backend/migrations/003_memory_rpc.sql` (optional `ivfflat` vector index + `match_incident_memories` RPC)

### 2. Backend & Celery Worker
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # or: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env         # fill in DATABASE_URL, SUPABASE_*, GROQ_API_KEY, etc.
```

Start Redis:
```bash
docker compose up -d
```

Start FastAPI and Celery worker:
```bash
uvicorn app.main:app --reload
celery -A app.core.celery_app worker --loglevel=info
```

### 3. Frontend (Next.js)
```bash
cd frontend
cp .env.example .env.local   # fill in NEXT_PUBLIC_API_URL and NEXT_PUBLIC_SUPABASE_*
npm install
npm run dev
```

Key UI routes:
- `/incidents` — Incident Dashboard
- `/incidents/new` — Create Incident (logs, metrics, DB logs, GitHub repo)
- `/incidents/[id]` — Live Investigation DAG View & Timeline
- `/incidents/[id]/rca` — Root Cause Analysis
- `/incidents/[id]/patch` — Patch Review & Human Approval
- `/incidents/[id]/report` — Incident Report & Export
- `/observability` — Observability & Cost Analytics
- `/dashboard` — Legacy Task Orchestrator (preserved)

---

## Testing & Benchmarking

Run all backend unit tests:
```bash
cd backend
python -m pytest tests/unit/ -v
```

Run the 7-scenario reproducible incident benchmark:
```bash
cd backend
python -m benchmarks.run_benchmark
```
