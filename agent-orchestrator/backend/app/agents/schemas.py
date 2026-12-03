from enum import Enum
from pydantic import BaseModel, Field


class AgentType(str, Enum):
    RESEARCH = "research"
    CODE = "code"
    REPORT = "report"


class Subtask(BaseModel):
    step_number: int = Field(description="Order in which this step should run, starting at 1")
    agent: AgentType = Field(description="Which worker agent should handle this step")
    instruction: str = Field(description="Clear, specific instruction for that agent to execute")


class Plan(BaseModel):
    goal_summary: str = Field(description="A one-sentence restatement of what the user wants")
    subtasks: list[Subtask] = Field(description="Ordered list of steps to achieve the goal")
    tokens_used: int = Field(default=0, description="Total tokens consumed generating this plan")


class ResearchResult(BaseModel):
    summary: str = Field(description="A concise summary answering the research instruction")
    sources: list[str] = Field(description="URLs of the sources used, for traceability")
    tokens_used: int = Field(default=0, description="Total tokens consumed for this research step")


class CodeResult(BaseModel):
    code: str = Field(description="The Python code that was generated")
    stdout: str = Field(description="Captured standard output from running the code")
    error: str | None = Field(default=None, description="Error message if execution failed")
    tokens_used: int = Field(default=0, description="Total tokens consumed generating this code")


class ReportResult(BaseModel):
    title: str = Field(description="A short title for the report")
    content: str = Field(description="The full report content, in markdown")
    tokens_used: int = Field(default=0, description="Total tokens consumed generating this report")