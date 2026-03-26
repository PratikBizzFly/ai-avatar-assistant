@echo off
echo Starting AI Avatar Frontend...
echo Make sure you have python installed and in PATH.
cd frontend
echo Frontend running at http://localhost:8000 (Check terminal output for explicit port if it falls back to 8000)
python -m http.server 3000
pause
