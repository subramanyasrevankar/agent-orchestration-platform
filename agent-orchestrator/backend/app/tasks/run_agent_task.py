from langgraph.types import Command

from app.core.celery_app import celery_app
# from app.agents.graph import build_graph
from app.agents.graph import get_graph


def _serialize_state(state, thread_id: str) -> dict:
    """
    Converts LangGraph's state object into plain JSON-serializable data,
    since Celery's result backend (Redis) can only store JSON - it doesn't
    know how to store our custom Pydantic objects (Plan, ReportResult, etc.)
    directly.
    """
    values = state.values
    is_paused = bool(state.next)

    interrupt_payload = None
    if is_paused:
        for task in state.tasks:
            if task.interrupts:
                interrupt_payload = task.interrupts[0].value
                break

    return {
        "thread_id": thread_id,
        "status": "awaiting_approval" if is_paused else "completed",
        "goal": values.get("goal"),
        "current_step": values.get("current_step"),
        "findings": values.get("findings", []),
        "final_report": (
            values["final_report"].model_dump()
            if values.get("final_report") else None
        ),
        "pending_approval": interrupt_payload,
    }



@celery_app.task(name="run_agent_task")
def run_agent_task(goal: str, thread_id: str) -> dict:
    """
    Starts a new agent run for the given goal. Runs until either it
    finishes completely, or pauses at the human-in-the-loop approval gate.
    """
    graph_app = get_graph()
    config = {"configurable": {"thread_id": thread_id}}

    graph_app.invoke({"goal": goal}, config=config)
    state = graph_app.get_state(config)

    return _serialize_state(state, thread_id)




@celery_app.task(name="resume_agent_task")
def resume_agent_task(thread_id: str, decision: str) -> dict:
    """
    Resumes a paused agent run (after a human approves/rejects a step),
    using the same thread_id so it picks up exactly where it left off.
    """
    graph_app = get_graph()
    config = {"configurable": {"thread_id": thread_id}}

    graph_app.invoke(Command(resume=decision), config=config)
    state = graph_app.get_state(config)

    return _serialize_state(state, thread_id)