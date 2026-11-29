# create_db.py - reads the .md files and builds the FAISS database
# Run it again every time you change your documents.

from pathlib import Path

from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_text_splitters import (
    MarkdownHeaderTextSplitter,
    RecursiveCharacterTextSplitter,
)

# ---------- SETTINGS ----------

BASE_DIR = Path(__file__).resolve().parent.parent
DATABASE_DIR = BASE_DIR / "database"  # folder with your .md files
FAISS_DIR = BASE_DIR / "faiss_db"  # folder where the database is saved

EMBEDDING_MODEL = "BAAI/bge-m3"  # same as rag.py

CHUNK_SIZE = 1000  # this embedding model only reads about 800-1000 characters
CHUNK_OVERLAP = 150


# ---------- STEP 1: READ AND SPLIT ONE FILE ----------


def split_file(file):

    text = file.read_text(encoding="utf-8")

    # Split at headings (#, ##, ###) so each piece is about one topic
    header_splitter = MarkdownHeaderTextSplitter(
        headers_to_split_on=[("#", "h1"), ("##", "h2"), ("###", "h3")],
        strip_headers=False,
    )
    sections = header_splitter.split_text(text)

    # If a section is still too long, cut it into smaller chunks
    size_splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP
    )
    chunks = size_splitter.split_documents(sections)

    # Write the headings at the top of every chunk, for example:
    # [School of ICT > B.Tech CSE > Fees]
    # This tells the chatbot which course the numbers belong to.
    for chunk in chunks:
        headings = []
        for key in ["h1", "h2", "h3"]:
            if key in chunk.metadata:
                headings.append(chunk.metadata[key])

        if headings:
            chunk.page_content = "[" + " > ".join(headings) + "]\n" + chunk.page_content

        chunk.metadata["source"] = file.name  # remember which file it came from

    return chunks


# ---------- STEP 2: BUILD THE DATABASE ----------


def build_database():

    if not DATABASE_DIR.exists():
        raise FileNotFoundError("Database folder not found!")

    all_chunks = []

    for file in DATABASE_DIR.rglob("*.md"):  # every .md file, even in sub-folders
        chunks = split_file(file)
        print(file.name, "->", len(chunks), "chunks")
        all_chunks.extend(chunks)

    if len(all_chunks) == 0:
        raise ValueError("No text found to store in FAISS!")

    print("Total chunks:", len(all_chunks))
    print("Creating embeddings... please wait")

    embeddings = HuggingFaceEmbeddings(
        model_name=EMBEDDING_MODEL,
        model_kwargs={"device": "cpu"},  # keep your small GPU free for the chat model
    )
    db = FAISS.from_documents(all_chunks, embeddings)

    db.save_local(str(FAISS_DIR))
    print("FAISS database created successfully!")


# ---------- RUN ----------

if __name__ == "__main__":
    build_database()
