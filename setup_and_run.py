import os
import sys
import subprocess
import time
from pathlib import Path

ENV_PATH = Path("backend/.env")

def setup_env():
    print("Checking environment variables...")
    if not ENV_PATH.exists():
        print("Creating .env template...")
        with open(ENV_PATH, "w") as f:
            f.write("GROQ_API_KEY=\n")
            f.write("OPENROUTER_API_KEY=\n")
            f.write("OPENAI_API_KEY=\n")
        print("A new '.env' file has been created at backend/.env.")
        print("Please open it and add your GROQ_API_KEY. (You can also add OPENROUTER_API_KEY as a fallback).")
        input("Press Enter once you have added your API keys to the .env file...")
    else:
        print("Environment file exists.")

def install_dependencies():
    print("Installing requirements...")
    req_path = Path("backend/requirements.txt")
    if req_path.exists():
        # Auto install dependencies using python's pip
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-r", str(req_path)])
    else:
        print("requirements.txt not found. Skipping...")

def run_servers():
    print("Starting backend server...")
    backend_p = subprocess.Popen([sys.executable, "-m", "uvicorn", "main:app", "--reload"], cwd="backend")
    
    print("Starting frontend server...")
    frontend_p = subprocess.Popen([sys.executable, "-m", "http.server", "3000"], cwd="frontend")
    
    print("\n✅ Setup complete! Both servers are running.")
    print("👉 Please open your browser and navigate to: http://localhost:3000")
    print("Press Ctrl+C to stop both servers.")
    
    try:
        backend_p.wait()
        frontend_p.wait()
    except KeyboardInterrupt:
        print("\nShutting down servers...")
        backend_p.terminate()
        frontend_p.terminate()

if __name__ == "__main__":
    setup_env()
    install_dependencies()
    run_servers()
