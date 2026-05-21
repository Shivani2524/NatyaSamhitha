import subprocess
import os
import sys

print("Starting FastAPI backend from project root...")
try:
    # Set PYTHONPATH
    env = os.environ.copy()
    env["PYTHONPATH"] = ".:backend"
    
    # Start uvicorn
    subprocess.run(['./backend/venv/bin/uvicorn', 'backend.app.main:app', '--reload', '--port', '8000'], env=env, check=True)
except Exception as e:
    print(f"Error starting server: {e}")
    sys.exit(1)
