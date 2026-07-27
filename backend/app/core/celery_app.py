import ssl

from celery import Celery

from app.core.config import settings

celery_app = Celery(
    "agent_orchestrator",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.tasks.run_agent_task"],  # tells Celery where to find @task functions
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_time_limit=300,
    task_soft_time_limit=270,
    broker_use_ssl={"ssl_cert_reqs": ssl.CERT_NONE},
    redis_backend_use_ssl={"ssl_cert_reqs": ssl.CERT_NONE},
)