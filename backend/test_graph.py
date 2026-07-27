"""
Tests the full graph end to end, including the human-in-the-loop pause.
"""

from dotenv import load_dotenv

load_dotenv()

from langgraph.types import Command
from app.agents.graph import build_graph

if __name__ == "__main__":
    app = build_graph()

    config = {"configurable": {"thread_id": "test-thread-1"}}

    goal = "Calculate the sum of the first 10 prime numbers using code, then write a short report"

    print(f"Goal: {goal}\n")
    print("Running graph until it needs approval...\n")

    app.invoke({"goal": goal}, config=config)

    # Check whether the graph is paused (has pending nodes left to run)
    state = app.get_state(config)

    if state.next:
        # Find the interrupt payload from the paused task
        interrupt_value = None
        for task in state.tasks:
            if task.interrupts:
                interrupt_value = task.interrupts[0].value
                break

        print("PAUSED FOR APPROVAL:")
        print(f"  {interrupt_value}\n")

        user_input = input("Approve this code execution? (yes/no): ").strip().lower()
        decision = "approve" if user_input == "yes" else "reject"

        print(f"\nResuming with decision: {decision}\n")
        app.invoke(Command(resume=decision), config=config)
        state = app.get_state(config)

    final_values = state.values
    print("\nFINAL STATE:")
    if final_values.get("final_report"):
        print(f"Title: {final_values['final_report'].title}\n")
        print(final_values["final_report"].content)
    else:
        print(final_values)