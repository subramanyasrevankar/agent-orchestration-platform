from fastapi import APIRouter, Depends, HTTPException
from app.core.auth import get_current_user
from app.core.supabase_client import get_supabase_admin_client

router = APIRouter(prefix="/tasks", tags=["trace"])


@router.get("/{task_id}/trace")
async def get_task_trace(
    task_id: str,
    user: dict = Depends(get_current_user),
):

    if task_id == "undefined" or not task_id:
        raise HTTPException(status_code=400, detail="Invalid task ID")

    admin_client = get_supabase_admin_client()

    # Ownership check - same pattern as your other task endpoints,
    # a regular user can only see the trace for their own tasks
    task_row = (
        admin_client.table("tasks").select("*").eq("id", task_id).single().execute()
    )
    if not task_row.data:
        raise HTTPException(status_code=404, detail="Task not found")

    if task_row.data["user_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not your task")

    logs_response = (
        admin_client.table("agent_logs")
        .select("*")
        .eq("task_id", task_id)
        .order("created_at", desc=False)
        .execute()
    )

    return {
        "task_id": task_id,
        "goal": task_row.data["goal"],
        "status": task_row.data["status"],
        "trace": logs_response.data,
    }