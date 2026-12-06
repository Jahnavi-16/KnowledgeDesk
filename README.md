# KnowledgeDesk

KnowledgeDesk is a source-grounded document Q&A workspace for small teams. This first slice includes document filtering, workspace navigation, cited answers, and a provider adapter that works in a no-key demo mode, with optional free local or free-tier model support.

## Why this project

The production roadmap is intentionally practical: private workspaces, document ingestion, semantic retrieval, citations, and safe AI responses. The goal is to demonstrate product thinking and reliable full-stack delivery—not just an AI chat box.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Free AI modes

The default `AI_PROVIDER=demo` mode needs no account, API key, or model download. To use a real model, copy `.env.example` to `.env.local` and choose one:

| Provider | Cost | Setup |
| --- | --- | --- |
| `demo` | Free | Works immediately with seeded, source-grounded answers |
| `ollama` | Free/local | Install Ollama, run `ollama run llama3.2:3b`, then set `AI_PROVIDER=ollama` |
| `gemini` | Free tier | Create a Gemini API key, set `GEMINI_API_KEY`, and set `AI_PROVIDER=gemini` |

The API retrieves local source passages first and sends only those passages to the selected model. If a model is unavailable, it falls back to the deterministic demo answer.

## Planned architecture

```text
Next.js App Router
  ├─ Workspace UI + accessible document browser
  ├─ Route handlers for uploads and questions
  ├─ PostgreSQL: workspaces, documents, chunks, citations
  ├─ Object storage: original files
  └─ Embeddings + LLM provider: retrieval and answer generation
```

## Free persistent document storage

The app still runs without credentials and keeps uploads in browser storage. For persistence across devices, create a free Supabase project, run [`supabase/schema.sql`](supabase/schema.sql) in its SQL Editor, then add `SUPABASE_URL` and the server-only `SUPABASE_SERVICE_ROLE_KEY` to Vercel and `.env.local`. Uploads are stored in a private bucket; Markdown and text files are chunked and indexed for grounded answers. PDF/DOCX files are stored securely and shown with a preview.

## Planned production features

- Authenticated workspaces with owner/member roles
- PDF and Markdown ingestion with file/type/size validation
- Chunking, embeddings, hybrid search, and citation metadata
- Answers that refuse unsupported questions and expose sources
- Demo mode with seeded documents and no secrets
- Unit/API tests, CI, rate limits, audit events, and deployment docs

## Current limitations

- PDF/DOCX text extraction and vector embeddings are not enabled yet; those files are stored and visible, while MD/TXT files are indexed with free Postgres full-text search.
- Ollama is local-only, so it is not reachable from a hosted deployment without a separately hosted model endpoint.
- Gemini usage depends on the provider's free-tier quotas and model availability.
- Authentication, PostgreSQL, object storage, embeddings, and billing are roadmap items.

## Environment variables

Copy `.env.example` to `.env.local` when implementing the production integrations. Never commit real keys.

