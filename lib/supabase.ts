import type { StoredDocument } from "./documents";

export type PersistentChunk = { content: string; document_id: string; chunk_index: number; documents?: { title?: string; file_type?: string } };

const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const persistenceEnabled = Boolean(url && key);

async function supabaseFetch(path: string, init: RequestInit = {}) {
  if (!url || !key) throw new Error("Supabase persistence is not configured");
  return fetch(`${url}${path}`, { ...init, headers: { apikey: key, Authorization: `Bearer ${key}`, ...init.headers } });
}

export async function listPersistentDocuments(): Promise<StoredDocument[]> {
  const response = await supabaseFetch("/rest/v1/documents?select=id,title,file_type,file_size,preview,storage_path,created_at&order=created_at.desc");
  if (!response.ok) throw new Error(`Document list failed (${response.status})`);
  const rows = await response.json() as { id: string; title: string; file_type: StoredDocument["type"]; file_size: number; preview: string; storage_path: string; created_at: string }[];
  return rows.map((row) => ({ id: row.id, title: row.title, type: row.file_type, size: row.file_size, preview: row.preview, storagePath: row.storage_path, uploadedAt: row.created_at }));
}

export async function findPersistentDocument(title: string) {
  const response = await supabaseFetch(`/rest/v1/documents?select=id,title,storage_path&title=eq.${encodeURIComponent(title)}&limit=1`);
  if (!response.ok) throw new Error(`Duplicate check failed (${response.status})`);
  const rows = await response.json() as { id: string; title: string; storage_path: string }[];
  return rows[0] ?? null;
}

export async function deletePersistentDocument(id: string, storagePath?: string) {
  const chunks = await supabaseFetch(`/rest/v1/document_chunks?document_id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!chunks.ok) throw new Error(`Chunk delete failed (${chunks.status})`);
  const document = await supabaseFetch(`/rest/v1/documents?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!document.ok) throw new Error(`Document delete failed (${document.status})`);
  if (storagePath) {
    await supabaseFetch("/storage/v1/object/documents", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ prefixes: [storagePath] }) });
  }
}

export async function searchPersistentChunks(question: string): Promise<PersistentChunk[]> {
  const response = await supabaseFetch("/rest/v1/document_chunks?select=content,document_id,chunk_index,documents(title,file_type)&limit=100");
  if (!response.ok) return [];
  const rows = await response.json() as PersistentChunk[];
  const tokens = new Set(question.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  return rows.map((row) => ({ row, score: (row.content.toLowerCase().match(/[a-z0-9]+/g) ?? []).reduce((n, token) => n + (tokens.has(token) ? 1 : 0), 0) })).filter((item) => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 2).map((item) => item.row);
}

export async function savePersistentDocument(input: { id: string; title: string; type: StoredDocument["type"]; size: number; preview: string; content: string; storagePath: string }) {
  const documentResponse = await supabaseFetch("/rest/v1/documents", { method: "POST", headers: { "content-type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ id: input.id, title: input.title, file_type: input.type, storage_path: input.storagePath, file_size: input.size, preview: input.preview }) });
  if (!documentResponse.ok) throw new Error(`Document save failed (${documentResponse.status})`);
  const chunks = input.content.match(/[\s\S]{1,1200}/g) ?? [];
  if (chunks.length) {
    const chunkResponse = await supabaseFetch("/rest/v1/document_chunks", { method: "POST", headers: { "content-type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(chunks.map((content, chunk_index) => ({ id: crypto.randomUUID(), document_id: input.id, chunk_index, content }))) });
    if (!chunkResponse.ok) throw new Error(`Chunk save failed (${chunkResponse.status})`);
  }
}

export async function uploadPersistentFile(path: string, file: File) {
  const response = await supabaseFetch(`/storage/v1/object/documents/${encodeURIComponent(path)}`, { method: "POST", headers: { "content-type": file.type || "application/octet-stream", "x-upsert": "false" }, body: file });
  if (!response.ok) throw new Error(`File upload failed (${response.status})`);
}

