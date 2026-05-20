# RAG Knowledge Integration

## Purpose

RAG allows the AI to use:
- Runbooks
- SOPs
- Incident reports
- OpenShift docs

---

# Folder Structure

```text
rag/
├── runbooks/
├── incidents/
├── sop/
├── architecture/
```

---

# Example Workflow

1. User asks question
2. AI searches vector DB
3. Relevant documents retrieved
4. AI combines docs + live cluster data

---

# Suggested Vector DBs

- ChromaDB
- Weaviate
- Pinecone
- pgvector
