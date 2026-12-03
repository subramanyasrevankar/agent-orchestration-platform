from langchain_groq import ChatGroq

from app.core.config import settings
from app.agents.schemas import Plan

PLANNER_SYSTEM_PROMPT = """You are a planning agent. Given a user's goal, break it \
down into a small, ordered list of concrete subtasks. Each subtask must be \
assigned to exactly one of these worker agents:

- research: searches the web and summarizes findings
- code: writes and executes code
- report: writes a final document or report

Keep the plan as short as possible while still fully achieving the goal. \
Do not invent agents that are not in this list."""


def build_planner_llm():
    return ChatGroq(
        model="openai/gpt-oss-20b",
        api_key=settings.groq_api_key,
        temperature=0,
    )


def create_plan(goal: str) -> Plan:

    llm = build_planner_llm()
    structured_llm = llm.with_structured_output(Plan, include_raw=True)

    result = structured_llm.invoke(
        [
            ("system", PLANNER_SYSTEM_PROMPT),
            ("human", goal),
        ]
    )

    plan: Plan = result["parsed"]
    raw_response = result["raw"]
    tokens_used = raw_response.response_metadata.get("token_usage", {}).get("total_tokens", 0)

    plan.tokens_used = tokens_used
    return plan