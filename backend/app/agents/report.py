from langchain_groq import ChatGroq

from app.core.config import settings
from app.agents.schemas import ReportResult

REPORT_SYSTEM_PROMPT = """You are a report-writing agent. Given the original \
goal and a set of findings gathered by other agents (research summaries, code \
outputs), write a clear, well-organized final report in markdown that fully \
addresses the goal. Only use the information provided - do not invent facts. \
Keep the report focused and readable - avoid excessive tables, LaTeX math \
notation, or overly long output. Aim for 150-300 words."""

TITLE_SYSTEM_PROMPT = """Given a report's content, write a short, clear title \
for it - 10 words or fewer. Return ONLY the title text, nothing else."""


def run_report_agent(goal: str, findings: str) -> ReportResult:

    llm = ChatGroq(
        model="openai/gpt-oss-20b",
        api_key=settings.groq_api_key,
        temperature=0.3,
    )

    # Step 1: generate the report content as plain text (no JSON constraint)
    content_response = llm.invoke(
        [
            ("system", REPORT_SYSTEM_PROMPT),
            ("human", f"Goal: {goal}\n\nFindings:\n{findings}"),
        ]
    )
    content = content_response.content.strip()
    content_tokens = content_response.response_metadata.get("token_usage", {}).get("total_tokens", 0)

    # Step 2: generate a short title separately - a small, simple call
    title_response = llm.invoke(
        [
            ("system", TITLE_SYSTEM_PROMPT),
            ("human", content[:500]),  # first 500 chars is enough context
        ]
    )
    title = title_response.content.strip().strip('"')
    title_tokens = title_response.response_metadata.get("token_usage", {}).get("total_tokens", 0)

    total_tokens = content_tokens + title_tokens

    return ReportResult(title=title, content=content, tokens_used=total_tokens)