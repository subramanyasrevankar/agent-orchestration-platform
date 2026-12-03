"""
Quick manual test for the research agent.
Run from inside backend/, with your venv activated:

    python test_research.py

Needs GEMINI_API_KEY and TAVILY_API_KEY set in your .env.
"""

from dotenv import load_dotenv

load_dotenv()

from app.agents.research import run_research_agent

if __name__ == "__main__":
    instruction = "Find the top 3 EV battery startups and a one-line description of each"
    print(f"Instruction: {instruction}\n")

    result = run_research_agent(instruction)

    print("Summary:")
    print(result.summary)
    print("\nSources:")
    for url in result.sources:
        print(f"  - {url}")
