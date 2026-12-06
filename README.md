# KnowledgeDesk

KnowledgeDesk is a source-grounded document Q&A workspace for small teams. This first slice is a polished, interaction-ready prototype with a real free demo retrieval route: document filtering, workspace navigation, cited answers, and a realistic activity view are implemented without paid APIs.

## Why this project

The production roadmap is intentionally practical: private workspaces, document ingestion, semantic retrieval, citations, and safe AI responses. The goal is to demonstrate product thinking and reliable full-stack delivery—not just an AI chat box.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Planned architecture

```text
Next.js App Router
  ├─ Workspace UI + accessible document browser
  ├─ Route handlers for uploads and questions
  ├─ PostgreSQL: workspaces, documents, chunks, citations
  ├─ Object storage: original files
  └─ Embeddings + LLM provider: retrieval and answer generation
```

## Planned production features

- Authenticated workspaces with owner/member roles
- PDF and Markdown ingestion with file/type/size validation
- Chunking, embeddings, hybrid search, and citation metadata
- Answers that refuse unsupported questions and expose sources
- Demo mode with seeded documents and no secrets
- Unit/API tests, CI, rate limits, audit events, and deployment docs

## Current limitations

- The prototype uses local demo data; it does not upload or persist documents yet.
- The answer panel is a deterministic UI fixture, not a live model call.
- The `/api/ask` route uses deterministic keyword retrieval in free demo mode; it is not an LLM or vector database yet.
- Authentication, PostgreSQL, object storage, embeddings, and billing are roadmap items.

## Environment variables

Copy `.env.example` to `.env.local` when implementing the production integrations. Never commit real keys.

