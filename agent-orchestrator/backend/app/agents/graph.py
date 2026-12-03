
from langgraph.graph import StateGraph, START, END
from langgraph.types import interrupt, Command
from langgraph.checkpoint.postgres import PostgresSaver
from langchain_core.runnables import RunnableConfig
from psycopg import Connection
from psycopg.rows import dict_row

from app.agents.state import OrchestratorState
from app.agents.planner import create_plan
from app.agents.research import run_research_agent
from app.agents.code_executor import run_code_agent
from app.agents.report import run_report_agent
from app.core.config import settings
from app.core.supabase_client import get_supabase_admin_client

MAX_STEPS = 15  # hard ceiling - protects against a stuck/looping plan


def _log_agent_step(task_id: str, agent_name: str, step_input: str, step_output: str, tokens_used: int = 0):
    """Writes one row to agent_logs, capturing what an agent did and how
    many tokens it used - this is the data both the trace viewer and
    the cost dashboard read."""
    admin_client = get_supabase_admin_client()
    admin_client.table("agent_logs").insert({
        "task_id": task_id,
        "agent_name": agent_name,
        "step_input": step_input,
        "step_output": step_output,
        "tokens_used": tokens_used,
    }).execute()


def _get_thread_id(config: RunnableConfig) -> str:
    return config["configurable"]["thread_id"]


# ---- Nodes -----------------------------------------------------------

def planner_node(state: OrchestratorState, config: RunnableConfig) -> dict:
    """Runs once at the start: turns the goal into a structured plan."""
    thread_id = _get_thread_id(config)
    plan = create_plan(state["goal"])

    _log_agent_step(
        task_id=thread_id,
        agent_name="planner",
        step_input=state["goal"],
        step_output=plan.model_dump_json(),
        tokens_used=plan.tokens_used,
    )

    return {
        "plan": plan,
        "current_step": 0,
        "findings": [],
        "failed": False,
        "failure_reason": None,
    }


def research_node(state: OrchestratorState, config: RunnableConfig) -> dict:
    thread_id = _get_thread_id(config)
    subtask = state["plan"].subtasks[state["current_step"]]
    result = run_research_agent(subtask.instruction)
    new_finding = f"[Research] {subtask.instruction}\n{result.summary}"

    _log_agent_step(
        task_id=thread_id,
        agent_name="research",
        step_input=subtask.instruction,
        step_output=result.summary,
        tokens_used=result.tokens_used,
    )

    return {
        "findings": state["findings"] + [new_finding],
        "current_step": state["current_step"] + 1,
    }


def code_node(state: OrchestratorState, config: RunnableConfig) -> dict:
    thread_id = _get_thread_id(config)
    subtask = state["plan"].subtasks[state["current_step"]]

    # --- Human-in-the-loop approval gate ---
    decision = interrupt(
        {
            "message": "Approval required before running generated code",
            "instruction": subtask.instruction,
        }
    )

    if decision != "approve":
        new_finding = f"[Code] Step skipped - not approved by user."
        _log_agent_step(
            task_id=thread_id,
            agent_name="code",
            step_input=subtask.instruction,
            step_output="Skipped - not approved by user",
            tokens_used=0,
        )
        return {
            "findings": state["findings"] + [new_finding],
            "current_step": state["current_step"] + 1,
        }

    result = run_code_agent(subtask.instruction)
    outcome = result.error if result.error else result.stdout
    new_finding = f"[Code] {subtask.instruction}\nOutput: {outcome}"

    _log_agent_step(
        task_id=thread_id,
        agent_name="code",
        step_input=subtask.instruction,
        step_output=f"Code:\n{result.code}\n\nOutput:\n{outcome}",
        tokens_used=result.tokens_used,
    )

    return {
        "findings": state["findings"] + [new_finding],
        "current_step": state["current_step"] + 1,
    }


def report_node(state: OrchestratorState, config: RunnableConfig) -> dict:
    thread_id = _get_thread_id(config)
    findings_text = "\n\n".join(state["findings"])
    result = run_report_agent(state["goal"], findings_text)

    _log_agent_step(
        task_id=thread_id,
        agent_name="report",
        step_input=findings_text,
        step_output=result.content,
        tokens_used=result.tokens_used,
    )

    return {
        "final_report": result,
        "current_step": state["current_step"] + 1,
    }


# ---- Routing -----------------------------------------------------------

def route_next_step(state: OrchestratorState) -> str:
    plan = state["plan"]
    step = state["current_step"]

    if step >= MAX_STEPS:
        return END

    if step >= len(plan.subtasks):
        return END

    next_agent = plan.subtasks[step].agent.value
    return next_agent


# ---- Build the graph -----------------------------------------------------------

def build_graph():
    graph = StateGraph(OrchestratorState)

    graph.add_node("planner", planner_node)
    graph.add_node("research", research_node)
    graph.add_node("code", code_node)
    graph.add_node("report", report_node)

    graph.add_edge(START, "planner")

    route_map = {
        "research": "research",
        "code": "code",
        "report": "report",
        END: END,
    }
    graph.add_conditional_edges("planner", route_next_step, route_map)
    graph.add_conditional_edges("research", route_next_step, route_map)
    graph.add_conditional_edges("code", route_next_step, route_map)
    graph.add_edge("report", END)

    conn = Connection.connect(
        settings.database_url,
        autocommit=True,
        prepare_threshold=0,
        row_factory=dict_row,
    )
    checkpointer = PostgresSaver(conn)
    checkpointer.setup()

    return graph.compile(checkpointer=checkpointer)


# Singleton pattern: build the graph once when this module is first
# imported, instead of reconnecting to Postgres on every single request.
_graph_instance = None


def get_graph():
    global _graph_instance
    if _graph_instance is None:
        _graph_instance = build_graph()
    return _graph_instance