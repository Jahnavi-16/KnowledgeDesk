# Architecture

KnowledgeDesk separates the user experience from ingestion and retrieval so the answer surface can remain fast and explainable.

```text
Browser
  │
  ├── Next.js App Router UI
  │     ├── workspace navigation
  │     ├── document browser
  │     └── cited answer view
  │
  ├── Route handlers
  │     ├── POST /api/documents (validate + enqueue ingestion)
  │     └── POST /api/questions (retrieve + generate + cite)
  │
  ├── PostgreSQL
  │     ├── workspaces / members
  │     ├── documents / document_chunks
  │     └── questions / citations / audit_events
  │
  ├── Object storage
  │     └── original private files
  │
  └── Retrieval provider
        ├── keyword retrieval over the demo corpus
        ├── optional Ollama or Gemini generation
        └── model response with source IDs and safe fallback
```

The model never receives an entire workspace. Retrieval scopes chunks by workspace and document permissions, and the answer contract requires citations or a safe “I couldn’t find that” response.
