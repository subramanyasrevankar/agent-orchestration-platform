from typing import TypedDict, Optional
from app.agents.schemas import Plan, ReportResult


class OrchestratorState(TypedDict):

    goal: str
    plan: Optional[Plan]
    current_step: int
    findings: list[str]
    final_report: Optional[ReportResult]
    failed: bool
    failure_reason: Optional[str]