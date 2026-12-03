# Agent orchestration platform

A multi-agent system where a user states a goal, a planner agent breaks it
into subtasks, specialized worker agents execute them, and risky actions
pause for human approval before running. Built with LangGraph, FastAPI,
Supabase (Postgres + Auth), and Redis/Celery.

## Phase 1 setup (Days 1-4)

### 1. Create your Supabase project
1. Go to supabase.com, create a free account, and create a new project.
2. In the dashboard, go to **Settings > API** and copy:
   - Project URL -> `SUPABASE_URL`
   - `anon` public key -> `SUPABASE_ANON_KEY`
   - `service_role` secret key -> `SUPABASE_SERVICE_ROLE_KEY`
3. Go to **Settings > Database** and copy the connection pooling string -> `DATABASE_URL`.

### 2. Run the schema
1. In the Supabase dashboard, open **SQL Editor**.
2. Paste the contents of `backend/schema.sql` and run it.
   This creates `profiles`, `tasks`, `agent_logs` tables, indexes, and
   Row Level Security policies (your RBAC layer), plus a trigger that
   auto-creates a profile row whenever someone signs up.

### 3. Enable Google OAuth (optional but planned)
1. In Supabase dashboard: **Authentication > Providers > Google**.
2. Toggle it on and paste your Google OAuth Client ID/Secret
   (create these in Google Cloud Console > APIs & Services > Credentials).
3. No custom backend OAuth code needed — Supabase handles the exchange.

### 4. Local backend setup
```
cd backend
python -m venv venv
source venv/bin/activate   # on Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# fill in .env with the values from step 1
```

### 5. Start Redis (for the task queue, added in Phase 3)
```
docker compose up -d
```

### 6. Run the API
```
uvicorn app.main:app --reload
```
- `GET http://localhost:8000/health` -> `{"status": "ok"}`
- `GET http://localhost:8000/tasks/me` -> requires a valid Supabase JWT
  in the `Authorization: Bearer <token>` header
- `GET http://localhost:8000/tasks/admin/all` -> requires role = admin

To get a real JWT for testing, sign up a user via Supabase Auth (from the
frontend later, or via the Supabase JS client / REST API for now), then
set that user's `role` to `'admin'` directly in the `profiles` table to
test the RBAC-protected route.

## What Phase 1 gives you
- Managed Postgres database with schema + indexes + RLS-based RBAC
- Auth via Supabase (email/password and Google OAuth, same JWT either way)
- FastAPI backend that verifies Supabase JWTs and enforces roles
- A working `/health` check and two example protected endpoints

## Phase 2: the agent system

Additional setup needed:
1. Get a free Tavily key from tavily.com -> `TAVILY_API_KEY` in `.env`
2. Get a Gemini key from aistudio.google.com/app/apikey -> `GEMINI_API_KEY`
3. Make sure `DATABASE_URL` in `.env` is the plain `postgresql://...`
   connection string (not `+asyncpg`) - the LangGraph checkpointer
   connects via psycopg directly.
4. `pip install -r requirements.txt` again to pick up the new packages.

Test each piece independently, in order:
```
python test_planner.py    # goal -> structured plan
python test_research.py   # web search + summarize
python test_graph.py      # full graph, including the approval pause
```

`test_graph.py` is the important one - it runs the whole system:
planner -> routes to the right worker agent for each step -> pauses
before running any code and asks you to type yes/no -> resumes ->
produces a final report. The pause/resume is backed by the Postgres
checkpointer, so the same thread_id could be resumed even after
restarting the script entirely.

### What Phase 2 gives you
- Planner agent (goal -> structured, ordered subtasks)
- Research agent (Tavily search + Gemini summarization)
- Code agent (Gemini-generated code, run in an isolated subprocess with
  a timeout - see the docstring in `code_executor.py` for the honest
  sandboxing tradeoffs)
- Report agent (final markdown report from all gathered findings)
- A LangGraph state graph wiring all of the above together with
  conditional routing based on the plan
- A human-in-the-loop approval gate before any code executes
- Postgres-backed checkpointing, so a task's progress is never lost

## Architecture
See the project diagrams: user goal -> planner agent -> one of three
worker agents (research / code / report) -> human approval gate ->
Postgres checkpointer -> final result. Auth (Supabase, Layer 2) is fully
decoupled from the agent system (Layer 4) - it only issues the JWT that
every other layer trusts.

## Roadmap
- Day 5-8: planner + worker agents (LangGraph)
- Day 9-10: checkpointing (Supabase Postgres) + human-in-the-loop approval
- Day 11-15: Celery task queue, security hardening, backup verification
- Day 16-20: observability, frontend dashboard, deployment
