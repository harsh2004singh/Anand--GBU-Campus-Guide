# =====================================
# 1. IMPORT LIBRARIES
# =====================================

from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from backend.rag import get_answer

# =====================================
# 2. CREATE FASTAPI APPLICATION
# =====================================

app = FastAPI(
    title="CampusGuide AI",
    description="GBU University Information Chatbot",
    version="1.0",
)

# Enable CORS so index.html (whether opened directly or via another port) can call /chat
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =====================================
# 3. DEFINE REQUEST FORMAT
# =====================================


class ChatInput(BaseModel):
    question: str


# =====================================
# 5. CHAT API
# =====================================


@app.post("/chat")
def chat(data: ChatInput):
    question = data.question.strip()

    if not question:
        return {"question": question, "answer": "Please enter a question about GBU."}

    try:
        answer = get_answer(question)
    except Exception as exc:
        answer = f"Error generating response from GBU knowledge base: {exc}"

    return {"question": question, "answer": answer}


# =====================================
# 6. SERVE THE FRONTEND (index.html, style.css, script.js)
# =====================================
# Mounted last so that /chat is matched first.

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"
if not FRONTEND_DIR.exists():
    FRONTEND_DIR = BASE_DIR  # fallback: files next to main1.py

app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
