@echo off
echo Starting AI Avatar Backend...
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --reload
pause
