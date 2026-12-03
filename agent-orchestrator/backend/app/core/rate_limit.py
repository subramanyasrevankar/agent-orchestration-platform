import time
import redis

from fastapi import Depends, HTTPException, status

from app.core.config import settings
from app.core.auth import get_current_user

_redis_client = redis.from_url(settings.redis_url, decode_responses=True, ssl_cert_reqs=None)


def rate_limiter(max_requests: int = 5, window_seconds: int = 60):

    async def check_rate_limit(user: dict = Depends(get_current_user)):
        current_window = int(time.time()) // window_seconds
        redis_key = f"ratelimit:{user['id']}:{current_window}"

        request_count = _redis_client.incr(redis_key)
        if request_count == 1:
            _redis_client.expire(redis_key, window_seconds)

        if request_count > max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Rate limit exceeded: max {max_requests} requests per {window_seconds} seconds",
            )

    return check_rate_limit