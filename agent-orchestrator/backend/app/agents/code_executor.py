
import subprocess
import sys
import tempfile
import os

from langchain_groq import ChatGroq

from app.core.config import settings
from app.agents.schemas import CodeResult

CODE_GEN_SYSTEM_PROMPT = """You are a code-writing agent. Given an instruction, \
write a single, self-contained Python script that accomplishes it. The script \
must print its final result using print(). Only use Python's standard library \
- do not import third-party packages, since they won't be available. \
Return ONLY the code, no explanation, no markdown fences."""


def _generate_code(instruction: str) -> tuple[str, int]:
    """Returns (code, tokens_used)."""
    llm = ChatGroq(
        model="openai/gpt-oss-20b",
        api_key=settings.groq_api_key,
        temperature=0,
    )
    response = llm.invoke(
        [
            ("system", CODE_GEN_SYSTEM_PROMPT),
            ("human", instruction),
        ]
    )
    code = response.content.strip()
    if code.startswith("```"):
        code = code.split("```")[1]
        if code.startswith("python"):
            code = code[len("python"):]

    tokens_used = response.response_metadata.get("token_usage", {}).get("total_tokens", 0)
    return code.strip(), tokens_used


def _execute_code(code: str, timeout_seconds: int = 10) -> tuple[str, str | None]:
    with tempfile.NamedTemporaryFile(mode="w", suffix=".py", delete=False) as f:
        f.write(code)
        script_path = f.name

    try:
        result = subprocess.run(
            [sys.executable, script_path],
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
        )
        if result.returncode != 0:
            return result.stdout, result.stderr.strip() or "Script exited with a non-zero status"
        return result.stdout, None

    except subprocess.TimeoutExpired:
        return "", f"Execution timed out after {timeout_seconds} seconds"
    finally:
        os.unlink(script_path)


def run_code_agent(instruction: str) -> CodeResult:
    code, tokens_used = _generate_code(instruction)
    stdout, error = _execute_code(code)
    return CodeResult(code=code, stdout=stdout, error=error, tokens_used=tokens_used)