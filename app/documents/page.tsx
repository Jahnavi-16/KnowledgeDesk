"use client";
/* eslint-disable @next/next/no-html-link-for-pages */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { uploadStorageKey, type StoredDocument } from "../../lib/documents";

const seeded: StoredDocument[] = [
  { id: "security", title: "Security handbook", type: "PDF", size: 0, uploadedAt: "2h ago", preview: "The incident lead owns coordination, creates an incident channel, and sends stakeholder updates every 30 minutes." },
  { id: "onboarding", title: "Client onboarding playbook", type: "DOCX", size: 0, uploadedAt: "Yesterday", preview: "The delivery lead confirms scope, success criteria, and the communication channel before implementation begins." },
  { id: "release", title: "Release checklist", type: "MD", size: 0, uploadedAt: "3d ago", preview: "Every production incident requires a documented follow-up and a written post-incident review within two business days." },
  { id: "support", title: "Support escalation guide", type: "PDF", size: 0, uploadedAt: "5d ago", preview: "Critical customer issues are acknowledged within 15 minutes and escalated to the on-call engineer when impact is confirmed." },
];

function formatSize(bytes: number) { return bytes ? `${(bytes / 1024).toFixed(1)} KB` : "Seeded source"; }

export default function DocumentsPage() {
  const [uploads, setUploads] = useState<StoredDocument[]>([]);
  const [selectedId, setSelectedId] = useState("security");
  useEffect(() => {
    const saved = window.localStorage.getItem(uploadStorageKey);
    if (saved) { try { setUploads(JSON.parse(saved) as StoredDocument[]); } catch { window.localStorage.removeItem(uploadStorageKey); } }
    const selected = new URLSearchParams(window.location.search).get("selected");
    if (selected) setSelectedId(selected);
    fetch("/api/documents").then((response) => response.ok ? response.json() : null).then((data: { documents?: StoredDocument[] } | null) => { if (data?.documents?.length) setUploads((current) => [...data.documents!, ...current]); }).catch(() => undefined);
  }, []);
  const allDocuments = useMemo(() => [...uploads, ...seeded].filter((doc, index, list) => list.findIndex((item) => item.title.toLowerCase() === doc.title.toLowerCase()) === index), [uploads]);
  const selected = allDocuments.find((doc) => doc.id === selectedId) ?? allDocuments[0];

  async function deleteDocument(doc: StoredDocument) {
    if (!window.confirm(`Delete ${doc.title}?`)) return;
    if (doc.id.startsWith("upload-")) {
      const saved = JSON.parse(window.localStorage.getItem(uploadStorageKey) ?? "[]") as StoredDocument[];
      window.localStorage.setItem(uploadStorageKey, JSON.stringify(saved.filter((item) => item.id !== doc.id)));
      setUploads((current) => current.filter((item) => item.id !== doc.id));
      return;
    }
    const response = await fetch(`/api/documents?id=${encodeURIComponent(doc.id)}`, { method: "DELETE" });
    if (response.ok) setUploads((current) => current.filter((item) => item.id !== doc.id));
  }

  return <main className="shell"><aside className="sidebar" aria-label="Workspace navigation"><div className="brand"><span className="brand-mark">K</span><span>KnowledgeDesk</span></div><div className="workspace-switcher"><span className="workspace-dot" /> Acme workspace <span className="chevron">⌄</span></div><nav className="nav-list"><Link className="nav-item" href="/"><span>⌂</span> Overview</Link><Link className="nav-item" href="/ask"><span>✦</span> Ask Desk</Link><Link className="nav-item active" href="/documents"><span>▤</span> Documents <b>{allDocuments.length}</b></Link><a className="nav-item" href="/#activity"><span>◌</span> Activity</a></nav><div className="sidebar-footer"><div className="usage-label"><span>Workspace storage</span><span>62%</span></div><div className="usage-bar"><span /></div><p>18.4 GB of 30 GB used</p><div className="profile"><span className="avatar">JV</span><span><strong>Jahnavi V.</strong><small>Owner</small></span><span className="more">•••</span></div></div></aside><section className="content documents-page"><header className="topbar"><div><p className="eyebrow">YOUR KNOWLEDGE BASE</p><h1>Documents</h1></div><Link href="/ask" className="secondary-button">Ask Desk</Link></header><div className="documents-layout"><section className="all-documents"><div className="documents-page-heading"><div><h2>All workspace documents</h2><p>Click a document to open its available preview.</p></div></div><div className="documents-list">{allDocuments.map((doc) => <div className={`document-row ${selected?.id === doc.id ? "selected" : ""}`} key={doc.id}><button className="document-row-main" onClick={() => setSelectedId(doc.id)}><span className="document-icon blue">{doc.type}</span><span className="document-row-info"><strong>{doc.title}</strong><small>{formatSize(doc.size)} · {doc.uploadedAt}</small></span><span className="card-arrow">↗</span></button>{doc.size > 0 && <button className="delete-button" onClick={() => void deleteDocument(doc)}>Delete</button>}</div>)}</div></section>{selected && <aside className="document-preview"><p className="eyebrow">DOCUMENT PREVIEW</p><div className="preview-icon">{selected.type}</div><h2>{selected.title}</h2><p className="preview-meta">{formatSize(selected.size)} · {selected.uploadedAt}</p><div className="preview-body"><p>{selected.preview}</p></div><p className="preview-note">{selected.size ? "Uploaded document. Persistent storage and indexed text are used for grounded answers." : "Seeded workspace source available for grounded answers."}</p><button className="text-button" onClick={() => void deleteDocument(selected)}>Delete document</button></aside>}</div></section></main>;
}

