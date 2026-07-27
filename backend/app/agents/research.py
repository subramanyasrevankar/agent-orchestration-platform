from tavily import TavilyClient
from langchain_groq import ChatGroq

from app.core.config import settings
from app.agents.schemas import ResearchResult

SUMMARIZER_SYSTEM_PROMPT = """You are a research summarization agent. You will \
be given a research instruction and a set of raw web search results. Write a \
concise, factual summary that directly addresses the instruction, using only \
information present in the search results. Do not invent facts."""


def _search_web(query: str, max_results: int = 5) -> list[dict]:
    client = TavilyClient(api_key=settings.tavily_api_key)
    response = client.search(query=query, max_results=max_results)
    return response.get("results", [])


def _summarize_with_llm(instruction: str, search_results: list[dict]) -> tuple[str, int]:

    llm = ChatGroq(
        model="openai/gpt-oss-20b",
        api_key=settings.groq_api_key,
        temperature=0,
    )

    results_text = "\n\n".join(
        f"Source: {r['url']}\nTitle: {r.get('title', '')}\nContent: {r.get('content', '')}"
        for r in search_results
    )

    response = llm.invoke(
        [
            ("system", SUMMARIZER_SYSTEM_PROMPT),
            ("human", f"Instruction: {instruction}\n\nSearch results:\n{results_text}"),
        ]
    )

    tokens_used = response.response_metadata.get("token_usage", {}).get("total_tokens", 0)
    return response.content, tokens_used


def run_research_agent(instruction: str) -> ResearchResult:
    search_results = _search_web(instruction)
    summary, tokens_used = _summarize_with_llm(instruction, search_results)
    sources = [r["url"] for r in search_results]

    return ResearchResult(summary=summary, sources=sources, tokens_used=tokens_used)