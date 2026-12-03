"""
Quick manual test for the planner agent.
Run this from inside backend/, with your venv activated:

    python test_planner.py

It does NOT need FastAPI, Supabase, or the server running — it only
needs GEMINI_API_KEY set in your .env.
"""

from dotenv import load_dotenv

load_dotenv()  # loads .env before app.core.config reads it

from app.agents.planner import create_plan

if __name__ == "__main__":
    goal = "Research the top 3 EV battery startups and write a comparison report"
    print(f"Goal: {goal}\n")

    plan = create_plan(goal)

    print(f"Goal summary: {plan.goal_summary}\n")
    print("Subtasks:")
    for task in plan.subtasks:
        print(f"  {task.step_number}. [{task.agent.value}] {task.instruction}")
