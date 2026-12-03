from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import tasks, trace

app = FastAPI(title="Agent Orchestration Platform", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # your frontend's origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from app.routers import tasks, trace, cost

app.include_router(tasks.router)
app.include_router(trace.router)
app.include_router(cost.router)

@app.get("/health")
async def health_check():
    """Simple liveness check used by uptime monitoring later."""
    return {"status": "ok"}