import os
import json
import urllib.request
import urllib.error
from pathlib import Path

# Load env variables
env_path = Path(__file__).resolve().parent / ".env"
env_vars = {}
if env_path.exists():
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, val = line.split("=", 1)
                env_vars[key.strip()] = val.strip().strip('"').strip("'")

supabase_url = env_vars.get("SUPABASE_URL", "").rstrip("/")
service_role_key = env_vars.get("SUPABASE_SERVICE_ROLE_KEY", "")

if not supabase_url or not service_role_key:
    print("Error: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not found in .env file.")
    exit(1)

email = "aenugukeerthanareddy@gmail.com"
password = "Reddy@0908"

print(f"Connecting to Supabase at: {supabase_url}...")
print(f"Attempting to create admin user: {email}...")

url = f"{supabase_url}/auth/v1/admin/users"
headers = {
    "apikey": service_role_key,
    "Authorization": f"Bearer {service_role_key}",
    "Content-Type": "application/json"
}

body = {
    "email": email,
    "password": password,
    "email_confirm": True,
    "app_metadata": {
        "role": "super_admin"
    },
    "user_metadata": {
        "name": "Keerthana Reddy"
    }
}

req = urllib.request.Request(
    url,
    data=json.dumps(body).encode("utf-8"),
    headers=headers,
    method="POST"
)

try:
    with urllib.request.urlopen(req) as response:
        resp_data = response.read().decode("utf-8")
        print("\nSuccess! Admin account created successfully!")
        print(f"Email: {email}")
        print("You can now log in to the admin portal.")
except urllib.error.HTTPError as e:
    resp_err = e.read().decode("utf-8")
    if e.code == 422 or "already exists" in resp_err.lower():
        print("\nUser already exists in Supabase. Promoting to super_admin and updating password...")
        
        # Get users to find ID
        list_url = f"{supabase_url}/auth/v1/admin/users?per_page=1000"
        list_req = urllib.request.Request(list_url, headers=headers, method="GET")
        try:
            with urllib.request.urlopen(list_req) as list_resp:
                users_data = json.loads(list_resp.read().decode("utf-8"))
                target_user = None
                for u in users_data.get("users", []):
                    if u.get("email") == email:
                        target_user = u
                        break
                
                if target_user:
                    user_id = target_user["id"]
                    update_url = f"{supabase_url}/auth/v1/admin/users/{user_id}"
                    update_body = {
                        "password": password,
                        "email_confirm": True,
                        "app_metadata": {
                            "role": "super_admin"
                        }
                    }
                    update_req = urllib.request.Request(
                        update_url,
                        data=json.dumps(update_body).encode("utf-8"),
                        headers=headers,
                        method="PUT"
                    )
                    with urllib.request.urlopen(update_req) as update_resp:
                        print("Success! Existing user has been promoted to super_admin and password updated.")
                else:
                    print("User exists but could not be located in user list.")
        except Exception as ex:
            print(f"Failed during user update: {str(ex)}")
    else:
        print(f"\nHTTP Error {e.code}: {resp_err}")
except Exception as e:
    print(f"\nUnexpected error: {str(e)}")
