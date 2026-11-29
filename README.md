# CampusGuide AI (GBU)

## One-time setup
1. Install Python 3.10+ and Ollama (https://ollama.com)
2. ollama pull qwen2.5:1.5b
3. pip install -r requirements.txt
4. Put your .md knowledge files in database/ (replace sample_template.md)

## Run
- Windows: run.bat       Mac/Linux: bash run.sh
- Then open http://127.0.0.1:8000

Re-run create_db.py (python backend/create_db.py) whenever the .md files change.

python -m uvicorn main:app --reload --port 8000

![alt text](image-1.png)
![alt text](image-2.png)

![alt text](image.png)
