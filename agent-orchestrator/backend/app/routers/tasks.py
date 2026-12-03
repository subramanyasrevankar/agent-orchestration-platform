import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.auth import get_current_user, require_role
from app.core.rate_limit import rate_limiter
from app.core.supabase_client import get_supabase_admin_client
from app.tasks.run_agent_task import run_agent_task, resume_agent_task
# from app.agents.graph import build_graph
from app.agents.graph import get_graph
router = APIRouter(prefix="/tasks", tags=["tasks"])


# ---- Request/response models (this is your input validation) ----

class GoalRequest(BaseModel):
    goal: str = Field(min_length=5, max_length=1000)


class ApprovalRequest(BaseModel):
    decision: Literal["approve", "reject"]


# ---- Existing endpoints (from Phase 1) ----

@router.get("/me")
async def get_my_profile(user: dict = Depends(get_current_user)):
    return {"id": user["id"], "email": user["email"], "role": user["role"]}


@router.get("/admin/all")
async def list_all_tasks(user: dict = Depends(require_role("admin"))):
    return {"message": f"Admin {user['email']} can see all tasks here"}


@router.get("/")
async def list_user_tasks(user: dict = Depends(get_current_user)):

    admin_client = get_supabase_admin_client()
    response = (
        admin_client.table("tasks")
        .select("id, goal, status, created_at, updated_at")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .execute()
    )
    return response.data


# ---- Submit a goal ----

@router.post("/", dependencies=[Depends(rate_limiter(max_requests=5, window_seconds=60))])
async def submit_task(
    request: GoalRequest,
    user: dict = Depends(get_current_user),
):

    task_id = str(uuid.uuid4())

    admin_client = get_supabase_admin_client()
    admin_client.table("tasks").insert({
        "id": task_id,
        "user_id": user["id"],
        "goal": request.goal,
        "status": "running",
    }).execute()

    run_agent_task.delay(goal=request.goal, thread_id=task_id)

    return {"task_id": task_id, "status": "running"}


# ---- Check status ----

@router.get("/{task_id}")
async def get_task_status(
    task_id: str,
    user: dict = Depends(get_current_user),
):

    admin_client = get_supabase_admin_client()
    task_row = (
        admin_client.table("tasks").select("*").eq("id", task_id).single().execute()
    )
    if not task_row.data:
        raise HTTPException(status_code=404, detail="Task not found")

    if task_row.data["user_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not your task")

    graph_app = get_graph()
    config = {"configurable": {"thread_id": task_id}}
    state = graph_app.get_state(config)

    is_paused = bool(state.next)
    interrupt_payload = None
    if is_paused:
        for t in state.tasks:
            if t.interrupts:
                interrupt_payload = t.interrupts[0].value
                break

    status = "awaiting_approval" if is_paused else "completed"

    admin_client.table("tasks").update({"status": status}).eq("id", task_id).execute()

    return {
        "task_id": task_id,
        "status": status,
        "current_step": state.values.get("current_step"),
        "findings": state.values.get("findings", []),
        "final_report": (
            state.values["final_report"].model_dump()
            if state.values.get("final_report") else None
        ),
        "pending_approval": interrupt_payload,
    }


# ---- Approve or reject a paused step ----

@router.post("/{task_id}/approve")
async def approve_task_step(
    task_id: str,
    request: ApprovalRequest,
    user: dict = Depends(get_current_user),
):

    admin_client = get_supabase_admin_client()
    task_row = (
        admin_client.table("tasks").select("*").eq("id", task_id).single().execute()
    )
    if not task_row.data:
        raise HTTPException(status_code=404, detail="Task not found")

    if task_row.data["user_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not your task")

    resume_agent_task.delay(thread_id=task_id, decision=request.decision)

    return {"task_id": task_id, "status": "resuming"}