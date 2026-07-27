from fastapi import APIRouter, Depends
from collections import defaultdict

from app.core.auth import get_current_user
from app.core.supabase_client import get_supabase_admin_client

router = APIRouter(prefix="/costs", tags=["costs"])

# Approximate cost per 1,000 tokens - adjust to match your actual provider
# pricing. This is illustrative; real production systems would pull live
# pricing per model rather than hardcoding a single rate.
COST_PER_1K_TOKENS = 0.0002


@router.get("/summary")
async def get_cost_summary(user: dict = Depends(get_current_user)):
    """
    Aggregates token usage across all of the current user's tasks,
    broken down by agent type. Powers the cost dashboard.
    """
    admin_client = get_supabase_admin_client()

    # Get all task IDs belonging to this user first
    tasks_response = (
        admin_client.table("tasks").select("id").eq("user_id", user["id"]).execute()
    )
    task_ids = [t["id"] for t in tasks_response.data]

    if not task_ids:
        return {
            "total_tokens": 0,
            "total_cost_usd": 0.0,
            "by_agent": {},
            "task_count": 0,
        }

    # Pull all agent_logs for those tasks
    logs_response = (
        admin_client.table("agent_logs")
        .select("agent_name, tokens_used")
        .in_("task_id", task_ids)
        .execute()
    )

    total_tokens = 0
    by_agent = defaultdict(int)

    for log in logs_response.data:
        tokens = log.get("tokens_used") or 0
        total_tokens += tokens
        by_agent[log["agent_name"]] += tokens

    total_cost = (total_tokens / 1000) * COST_PER_1K_TOKENS

    by_agent_breakdown = {
        agent: {
            "tokens": tokens,
            "cost_usd": round((tokens / 1000) * COST_PER_1K_TOKENS, 6),
        }
        for agent, tokens in by_agent.items()
    }

    return {
        "total_tokens": total_tokens,
        "total_cost_usd": round(total_cost, 6),
        "by_agent": by_agent_breakdown,
        "task_count": len(task_ids),
    }