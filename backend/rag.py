# rag.py - CampusGuide AI (answers questions using the FAISS database)

from pathlib import Path
from functools import lru_cache
from time import perf_counter

from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_ollama import ChatOllama

# =====================================
# SETTINGS
# =====================================

BASE_DIR = Path(__file__).resolve().parent.parent
FAISS_DIR = BASE_DIR / "faiss_db"

EMBEDDING_MODEL = "BAAI/bge-m3"
LLM_MODEL = "qwen2.5:1.5b"

MAX_DISTANCE = 1.3
TOP_K = 4

NOT_FOUND = "I couldn't find this information in the GBU knowledge base."

# =====================================
# LOAD EMBEDDINGS ONCE
# =====================================

print("Initializing embedding model...")

embeddings = HuggingFaceEmbeddings(
    model_name=EMBEDDING_MODEL,
    model_kwargs={"device": "cpu"},
)

# =====================================
# INITIALIZE OLLAMA
# =====================================

llm = ChatOllama(
    model=LLM_MODEL,
    base_url="http://localhost:11434",
    temperature=0,
    num_predict=250,
    keep_alive="30m",
)

# =====================================
# LOAD FAISS ONLY ONCE
# =====================================

@lru_cache(maxsize=1)
def load_database():

    start = perf_counter()

    index_file = FAISS_DIR / "index.faiss"

    if not index_file.exists():
        raise FileNotFoundError(
            f"FAISS database not found at: {FAISS_DIR}. "
            "Run python -m backend.create_db first."
        )

    vector_db = FAISS.load_local(
        str(FAISS_DIR),
        embeddings,
        allow_dangerous_deserialization=True,
    )

    print(
        f"FAISS loaded in {perf_counter() - start:.2f} seconds"
    )

    return vector_db


# =====================================
# CASUAL CONVERSATION
# =====================================

casual_replies = {
    "hi": "Hello! 👋 How can I help you with university information?",
    "hello": "Hello! 👋 How can I help you with university information?",
    "hey": "Hey! 😊 What would you like to know about GBU?",
    "how are you": "I'm doing great! 😊 How can I help you?",
    "who are you": (
        "I'm CampusGuide AI, your Gautam Buddha University "
        "information assistant."
    ),
    "what can you do": (
        "I can answer questions about GBU courses, schools, "
        "admissions, fees and facilities."
    ),
    "thanks": "You're welcome! 😊",
    "bye": "Goodbye! 👋",
}


def casual_response(question):

    cleaned = question.lower().strip()

    for symbol in "?!.,":
        cleaned = cleaned.replace(symbol, "")

    return casual_replies.get(cleaned)


# =====================================
# MAIN RAG FUNCTION
# =====================================

def get_answer(question):

    total_start = perf_counter()

    # 1. Casual conversation
    casual_answer = casual_response(question)

    if casual_answer:
        return casual_answer

    try:

        # 2. Load FAISS
        vector_db = load_database()

        # 3. Retrieve relevant documents
        search_start = perf_counter()

        results = vector_db.similarity_search_with_score(
            question,
            k=TOP_K
        )

        print(
            f"Retrieval time: "
            f"{perf_counter() - search_start:.2f} seconds"
        )

        # 4. Print scores for debugging
        good_chunks = []

        for doc, distance in results:

            print(
                f"Retrieved score: {float(distance):.4f} "
                f"| Source: {doc.metadata.get('source', 'Unknown')}"
            )

            if float(distance) <= MAX_DISTANCE:
                good_chunks.append(doc.page_content)

        print(f"Relevant chunks: {len(good_chunks)}")

        if not good_chunks:
            return NOT_FOUND

        # 5. Build context
        context = "\n\n".join(good_chunks)

        prompt = f"""You are CampusGuide AI,
an assistant for Gautam Buddha University (GBU),
Greater Noida, Uttar Pradesh, India.

STRICT RULES:
1. Answer using ONLY the provided context.
2. Never invent university facts.
3. Do not confuse GBU with another university.
4. If information is missing, say:
   "{NOT_FOUND}"
5. Give concise, student-friendly answers.
6. Preserve dates, numbers and programme names accurately.

CONTEXT:
{context}

QUESTION:
{question}

ANSWER:"""

        # 6. Generate response
        generation_start = perf_counter()

        response = llm.invoke(prompt)

        print(
            f"LLM generation time: "
            f"{perf_counter() - generation_start:.2f} seconds"
        )

        print(
            f"Total processing time: "
            f"{perf_counter() - total_start:.2f} seconds"
        )

        return response.content

    except Exception as exc:

        print(f"RAG ERROR: {type(exc).__name__}: {exc}")

        return (
            "Sorry, an error occurred while processing your question. "
            "Please check the backend terminal."
        )


# =====================================
# DIRECT TEST
# =====================================

if __name__ == "__main__":

    print("CampusGuide AI is ready!")

    while True:

        question = input("\nYou: ")

        if question.lower() in ["exit", "quit"]:
            break

        print("\nBot:", get_answer(question))

