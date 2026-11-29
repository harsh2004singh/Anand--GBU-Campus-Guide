@echo off
REM Windows: double-click or run "run.bat"
python backend\create_db.py
uvicorn main1:app --port 8000
