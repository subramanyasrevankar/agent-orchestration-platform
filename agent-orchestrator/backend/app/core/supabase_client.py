from supabase import create_client, Client
from app.core.config import settings


def get_supabase_client() -> Client:

    return create_client(settings.supabase_url, settings.supabase_publishable_key)


def get_supabase_admin_client() -> Client:

    return create_client(settings.supabase_url, settings.supabase_secret_key)
