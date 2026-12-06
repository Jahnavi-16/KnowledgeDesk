-- Run once in Supabase SQL Editor. Storage and Postgres are both available on the free tier.
create table if not exists public.documents (
  id uuid primary key,
  title text not null,
  file_type text not null check (file_type in ('PDF', 'DOCX', 'MD', 'TXT')),
  storage_path text not null unique,
  file_size bigint not null default 0,
  preview text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.document_chunks (
  id uuid primary key,
  document_id uuid not null references public.documents(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  created_at timestamptz not null default now(),
  unique(document_id, chunk_index)
);

create index if not exists document_chunks_content_idx on public.document_chunks using gin (to_tsvector('english', content));
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;

-- The app uses the server-only service role key, so no public policies are needed.
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

