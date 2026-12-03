import httpx

SUPABASE_URL = "https://itlwfctkqaatdpecoxqh.supabase.co"
ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml0bHdmY3RrcWFhdGRwZWNveHFoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ0MjU4NzMsImV4cCI6MjEwMDAwMTg3M30.OXIX3jx7f_jTdYXJb9hNTc_mV3_4CpidubsTfZQQxPs"
EMAIL = "eng23cs0202@dsu.edu.in"
PASSWORD = "Roopas@12345"

response = httpx.post(
    f"{SUPABASE_URL}/auth/v1/token?grant_type=password",
    headers={
        "apikey": ANON_KEY,
        "Content-Type": "application/json",
    },
    json={"email": EMAIL, "password": PASSWORD},
)

print("Status code:", response.status_code)
print("Response:", response.json())