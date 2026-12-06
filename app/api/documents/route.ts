import { NextResponse } from "next/server";
import { deletePersistentDocument, findPersistentDocument, listPersistentDocuments, persistenceEnabled, savePersistentDocument, uploadPersistentFile } from "../../../lib/supabase";

export const runtime = "nodejs";

const allowed = new Set(["PDF", "DOCX", "MD", "TXT"]);

export async function GET() {
  if (!persistenceEnabled) return NextResponse.json({ documents: [], configured: false });
  try { return NextResponse.json({ documents: await listPersistentDocuments(), configured: true }); }
  catch (error) { return NextResponse.json({ error: "Could not load persisted documents.", detail: error instanceof Error ? error.message : "Supabase request failed" }, { status: 502 }); }
}

export async function POST(request: Request) {
  if (!persistenceEnabled) return NextResponse.json({ error: "Persistent storage is not configured yet.", configured: false }, { status: 503 });
  const form = await request.formData();
  const file = form.get("file");
  const replaceId = typeof form.get("replaceId") === "string" ? String(form.get("replaceId")) : "";
  if (!(file instanceof File)) return NextResponse.json({ error: "Attach a file." }, { status: 400 });
  const type = file.name.split(".").pop()?.toUpperCase() ?? "";
  if (!allowed.has(type)) return NextResponse.json({ error: "Allowed files: PDF, DOCX, MD, or TXT." }, { status: 400 });
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "Files must be 10 MB or smaller." }, { status: 400 });
  const id = crypto.randomUUID();
  const title = file.name.replace(/\.[^/.]+$/, "");
  const storagePath = `${id}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
  let content = type === "MD" || type === "TXT" ? (await file.text()).slice(0, 200_000) : "";
  if (type === "PDF") {
    try {
      const pdfParse = (await import("pdf-parse")).default;
      const parsed = await pdfParse(Buffer.from(await file.arrayBuffer()));
      content = parsed.text.slice(0, 200_000);
    } catch {
      return NextResponse.json({ error: "This PDF could not be read. Try exporting it as a text-based PDF." }, { status: 422 });
    }
  }
  const preview = content.slice(0, 1200) || "Binary file stored securely. Text extraction is unavailable for this file.";
  try {
    const existing = await findPersistentDocument(title);
    if (existing && !replaceId) return NextResponse.json({ duplicate: true, existing }, { status: 409 });
    if (existing && replaceId === existing.id) await deletePersistentDocument(existing.id, existing.storage_path);
    await uploadPersistentFile(storagePath, file);
    await savePersistentDocument({ id, title, type: type as "PDF" | "DOCX" | "MD" | "TXT", size: file.size, preview, content, storagePath });
    return NextResponse.json({ id, title, type, size: file.size, preview, uploadedAt: new Date().toISOString(), persisted: true }, { status: 201 });
  } catch { return NextResponse.json({ error: "The file could not be persisted. Check the Supabase setup." }, { status: 502 }); }
}

export async function DELETE(request: Request) {
  if (!persistenceEnabled) return NextResponse.json({ error: "Persistent storage is not configured yet." }, { status: 503 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Document id is required." }, { status: 400 });
  try {
    const docs = await listPersistentDocuments();
    const doc = docs.find((item) => item.id === id);
    await deletePersistentDocument(id, doc?.storagePath);
    return NextResponse.json({ deleted: true });
  } catch { return NextResponse.json({ error: "The document could not be deleted." }, { status: 502 }); }
}

