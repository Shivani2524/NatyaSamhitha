import subprocess
import os
import sys

print("Starting Next.js frontend...")
try:
    # Set CWD to frontend
    frontend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'frontend')
    
    # Run npm run dev in frontend dir
    subprocess.run(['npm', 'run', 'dev'], cwd=frontend_dir, check=True)
except Exception as e:
    print(f"Error starting frontend: {e}")
    sys.exit(1)
