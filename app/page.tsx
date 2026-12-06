"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { uploadStorageKey, type StoredDocument } from "../lib/documents";

type DocumentItem = {
  id: string;
  title: string;
  type: "PDF" | "DOCX" | "MD" | "TXT";
  pages: number;
  updated: string;
  topics: string[];
  color: string;
};

const documents: DocumentItem[] = [
  { id: "security", title: "Security handbook", type: "PDF", pages: 24, updated: "2h ago", topics: ["Access", "Incident response"], color: "coral" },
  { id: "onboarding", title: "Client onboarding playbook", type: "DOCX", pages: 12, updated: "Yesterday", topics: ["Sales", "Delivery"], color: "mint" },
  { id: "release", title: "Release checklist", type: "MD", pages: 8, updated: "3d ago", topics: ["Engineering", "Quality"], color: "blue" },
  { id: "support", title: "Support escalation guide", type: "PDF", pages: 18, updated: "5d ago", topics: ["Support", "SLA"], color: "violet" },
];

const documentContext: Record<string, { label: string; page: string; excerpt: string }> = {
  security: { label: "Security handbook", page: "p. 14", excerpt: "The incident lead owns coordination, creates an incident channel, and sends stakeholder updates every 30 minutes." },
  release: { label: "Release checklist", page: "p. 6", excerpt: "Every production incident requires a documented follow-up and a written post-incident review within two business days." },
  onboarding: { label: "Client onboarding playbook", page: "p. 4", excerpt: "The delivery lead confirms scope, success criteria, and the communication channel before implementation begins." },
  support: { label: "Support escalation guide", page: "p. 9", excerpt: "Critical customer issues are acknowledged within 15 minutes and escalated to the on-call engineer when impact is confirmed." },
};

const answer = {
  title: "What is the escalation path for a production incident?",
  body: "Create an incident channel, assign an incident lead, and acknowledge the alert within 15 minutes. The lead coordinates mitigation, keeps stakeholders updated every 30 minutes, and schedules a written post-incident review within two business days.",
  citations: [
    { label: "Security handbook", page: "p. 14", excerpt: "The incident lead owns coordination and stakeholder updates." },
    { label: "Release checklist", page: "p. 6", excerpt: "Every production incident requires a documented follow-up." },
  ],
};

type AnswerPayload = typeof answer & { grounded?: boolean; mode?: string };
type Citation = AnswerPayload["citations"][number];

export default function Home() {
  const router = useRouter();
  const [documentList, setDocumentList] = useState(documents);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState("security");
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState(false);
  const [liveAnswer, setLiveAnswer] = useState<AnswerPayload>(answer);
  const [isAsking, setIsAsking] = useState(false);
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null);
  const [uploadMessage, setUploadMessage] = useState("");
  const [duplicatePrompt, setDuplicatePrompt] = useState<{ file: File; id: string } | null>(null);
  const answerSectionRef = useRef<HTMLElement>(null);
  const contextPanelRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(uploadStorageKey);
    if (!saved) return;
    try {
      const uploads = JSON.parse(saved) as StoredDocument[];
      const uploadedItems = uploads.map((upload) => ({ id: upload.id, title: upload.title, type: upload.type, pages: 1, updated: "Just now", topics: ["Uploaded"], color: "blue" as const }));
      setDocumentList((current) => [...uploadedItems, ...current].filter((doc, index, list) => list.findIndex((item) => item.title.toLowerCase() === doc.title.toLowerCase()) === index));
    } catch {
      window.localStorage.removeItem(uploadStorageKey);
    }
  }, []);

  function askDesk() {
    if (!question.trim() || isAsking) return;
    router.push(`/ask?q=${encodeURIComponent(question.trim())}`);
  }

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return documentList;
    return documentList.filter((doc) => `${doc.title} ${doc.topics.join(" ")}`.toLowerCase().includes(normalized));
  }, [query, documentList]);

  const visibleCitations = asked ? liveAnswer.citations : answer.citations;

  async function addDocument(file: File, replaceId?: string) {
    const extension = file.name.split(".").pop()?.toUpperCase();
    if (!extension || !["PDF", "DOCX", "MD", "TXT"].includes(extension)) { setUploadMessage("Allowed files: PDF, DOCX, MD, or TXT."); return; }
    if (file.size > 10 * 1024 * 1024) { setUploadMessage("Files must be 10 MB or smaller."); return; }
    const persistentForm = new FormData();
    persistentForm.append("file", file);
    if (replaceId) persistentForm.append("replaceId", replaceId);
    try {
      let response = await fetch("/api/documents", { method: "POST", body: persistentForm });
      if (response.status === 409) {
        const duplicate = await response.json() as { existing?: { id: string } };
        if (!duplicate.existing?.id) { setUploadMessage("This document already exists."); return; }
        setDuplicatePrompt({ file, id: duplicate.existing.id });
        return;
      }
      if (response.ok) {
        const saved = await response.json() as StoredDocument;
        const newDocument: DocumentItem = { id: saved.id, title: saved.title, type: saved.type, pages: 1, updated: "Just now", topics: ["Uploaded"], color: "blue" };
        setUploadMessage(`${file.name} saved to the workspace.`);
        setDocumentList((current) => [newDocument, ...current].filter((doc, index, list) => list.findIndex((item) => item.title.toLowerCase() === doc.title.toLowerCase()) === index));
        setActiveId(newDocument.id);
        setSelectedCitation({ label: newDocument.title, page: "Uploaded file", excerpt: saved.preview });
        requestAnimationFrame(() => answerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
        return;
      }
    } catch { /* use the local demo fallback below */ }
    setUploadMessage(`${file.name} added to this browser session. Add Supabase env vars for persistent storage.`);
    const type: DocumentItem["type"] = extension as DocumentItem["type"];
    const id = `upload-${Date.now()}`;
    const newDocument: DocumentItem = { id, title: file.name.replace(/\.[^/.]+$/, ""), type, pages: 1, updated: "Just now", topics: ["New upload"], color: "blue" };
    const preview = type === "MD" || type === "TXT" ? (await file.text()).slice(0, 1200) : "Binary file uploaded. Preview extraction will be added with document ingestion.";
    const uploaded: StoredDocument = { id, title: newDocument.title, type, size: file.size, uploadedAt: new Date().toISOString(), preview };
    const currentUploads = JSON.parse(window.localStorage.getItem(uploadStorageKey) ?? "[]") as StoredDocument[];
    window.localStorage.setItem(uploadStorageKey, JSON.stringify([uploaded, ...currentUploads]));
    setDocumentList((current) => [newDocument, ...current]);
    setActiveId(id);
    setSelectedCitation({ label: newDocument.title, page: "New upload", excerpt: "This file was added to the local prototype. Persistent ingestion and indexing will be connected in the production data phase." });
    requestAnimationFrame(() => answerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return (
    <main className="shell">
      <aside className="sidebar" aria-label="Workspace navigation">
        <div className="brand"><span className="brand-mark">K</span><span>KnowledgeDesk</span></div>
        <div className="workspace-switcher"><span className="workspace-dot" /> Acme workspace <span className="chevron">⌄</span></div>
        <nav className="nav-list">
          <a className="nav-item active" href="#workspace"><span>⌂</span> Overview</a>
          <Link className="nav-item" href="/ask"><span>✦</span> Ask Desk</Link>
          <Link className="nav-item" href="/documents"><span>▤</span> Documents <b>{documentList.length}</b></Link>
          <Link className="nav-item" href="#activity"><span>◌</span> Activity</Link>
        </nav>
        <div className="sidebar-footer">
          <div className="usage-label"><span>Workspace storage</span><span>62%</span></div>
          <div className="usage-bar"><span /></div>
          <p>18.4 GB of 30 GB used</p>
          <div className="profile"><span className="avatar">JV</span><span><strong>Jahnavi V.</strong><small>Owner</small></span><span className="more">•••</span></div>
        </div>
      </aside>

      <section className="content" id="workspace">
        <header className="topbar"><div><p className="eyebrow">KNOWLEDGE WORKSPACE</p><h1>Good morning, Jahnavi.</h1></div><button className="icon-button" aria-label="Notifications">♢<span className="notification-dot" /></button></header>

        <section className="hero-card">
          <div><p className="eyebrow light">ASK YOUR KNOWLEDGE BASE</p><h2>Find the answer.<br /><em>Keep moving.</em></h2><p className="hero-copy">Search across your private documents and get concise answers with the exact sources to verify them.</p></div>
          <div className="hero-orbit"><span className="orbit orbit-one" /><span className="orbit orbit-two" /><span className="orbit-core">✦</span><span className="orbit-label label-one">Cited</span><span className="orbit-label label-two">Private</span></div>
        </section>

        <section className="ask-card" aria-label="Ask a question">
          <div className="ask-icon">✦</div>
          <input value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => event.key === "Enter" && askDesk()} placeholder="Ask anything about your workspace..." aria-label="Question" />
          <button onClick={askDesk} disabled={!question.trim() || isAsking}>{isAsking ? "Searching…" : "Ask Desk"} <span>↗</span></button>
        </section>

        <div className="section-heading"><div><p className="eyebrow">YOUR KNOWLEDGE BASE</p><h2>Recent documents</h2></div><input ref={uploadInputRef} type="file" accept=".pdf,.docx,.md,.txt" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void addDocument(file); event.target.value = ""; }} /><div className="upload-actions"><button className="secondary-button" onClick={() => uploadInputRef.current?.click()}>＋ Add document</button>{uploadMessage && <span className="upload-message" role="status">{uploadMessage}</span>}</div></div>
        <section className="document-grid" id="documents">
          {filtered.map((doc) => <button key={doc.id} className={`document-card ${activeId === doc.id ? "selected" : ""}`} onClick={() => router.push(`/documents?selected=${encodeURIComponent(doc.id)}`)} aria-label={`Open ${doc.title}`}><div className={`document-icon ${doc.color}`}>{doc.type}</div><div className="document-info"><h3>{doc.title}</h3><p>{doc.pages} pages <span>·</span> Updated {doc.updated}</p><div className="topic-list">{doc.topics.map((topic) => <span key={topic}>{topic}</span>)}</div></div><span className="card-arrow">↗</span></button>)}
          {!filtered.length && <div className="empty-state">No documents match “{query}”. Try a topic or title.</div>}
        </section>

        <section className="workspace-grid" id="activity" ref={answerSectionRef}>
          <div className="answer-card"><div className="answer-header"><div><p className="eyebrow">LATEST ANSWER</p><h2>{asked ? liveAnswer.title : answer.title}</h2></div><span className="confidence">{liveAnswer.grounded === false ? "Review sources" : "94% grounded"}</span></div><p className="answer-body">{asked ? liveAnswer.body : answer.body}</p><div className="citation-list">{visibleCitations.map((citation) => <button className={`citation ${selectedCitation?.label === citation.label ? "citation-selected" : ""}`} key={`${citation.label}-${citation.page}`} onClick={() => setSelectedCitation(citation)} aria-pressed={selectedCitation?.label === citation.label}><span className="citation-badge">⌁</span><div><strong>{citation.label} <small>{citation.page}</small></strong><p>“{citation.excerpt}”</p></div><span className="citation-arrow">↗</span></button>)}</div>{selectedCitation && <div className="context-panel" ref={contextPanelRef} tabIndex={-1} role="status"><div><p className="eyebrow">SOURCE CONTEXT</p><strong>{selectedCitation.label} · {selectedCitation.page}</strong></div><p>{selectedCitation.excerpt}</p><button className="context-close" onClick={() => setSelectedCitation(null)}>Close</button></div>}<button className="text-button" onClick={() => { if (!selectedCitation) setSelectedCitation(visibleCitations[0] ?? null); requestAnimationFrame(() => { contextPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); contextPanelRef.current?.focus(); }); }}>Open answer in context <span>→</span></button></div>
          <div className="activity-card"><div className="section-heading compact"><div><p className="eyebrow">ACTIVITY</p><h2>Workspace pulse</h2></div></div><div className="pulse-stat"><strong>86%</strong><span>of questions answered<br />with a source</span></div><div className="mini-chart" aria-label="Answer quality trend"><span style={{ height: "38%" }} /><span style={{ height: "48%" }} /><span style={{ height: "45%" }} /><span style={{ height: "62%" }} /><span style={{ height: "58%" }} /><span style={{ height: "78%" }} /><span style={{ height: "92%" }} /></div><div className="activity-row"><span className="status-dot green" /> 12 questions this week <strong>+28%</strong></div></div>
        </section>
        <footer className="footer"><span>KnowledgeDesk prototype · Built for private, source-grounded answers</span><span>Last synced just now</span></footer>
      </section>
      {duplicatePrompt && <div className="modal-backdrop" role="presentation"><section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="duplicate-title"><div className="modal-icon">↻</div><p className="eyebrow">DOCUMENT ALREADY EXISTS</p><h2 id="duplicate-title">Update this document?</h2><p><strong>{duplicatePrompt.file.name}</strong> is already in your workspace. Updating it replaces the existing file and refreshes its indexed content.</p><div className="modal-actions"><button className="secondary-button" onClick={() => { setDuplicatePrompt(null); setUploadMessage("Upload cancelled; the existing document was kept."); }}>Keep existing</button><button className="primary-button" onClick={() => { const pending = duplicatePrompt; setDuplicatePrompt(null); void addDocument(pending.file, pending.id); }}>Update document</button></div></section></div>}
    </main>
  );
}

