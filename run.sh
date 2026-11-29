#!/usr/bin/env bash
# Mac/Linux: bash run.sh
python backend/create_db.py
uvicorn main1:app --port 8000
