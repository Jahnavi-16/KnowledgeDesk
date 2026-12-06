"use client";
/* eslint-disable @next/next/no-html-link-for-pages */

import { useEffect, useState } from "react";
import Link from "next/link";

type Citation = { label: string; page: string; excerpt: string };
type Answer = { title: string; body: string; citations: Citation[]; grounded?: boolean; mode?: string };

const emptyAnswer: Answer = { title: "Ask your workspace", body: "I only answer from the documents available in this workspace.", citations: [], grounded: false };

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [submittedQuestion, setSubmittedQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer>(emptyAnswer);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function ask(value = question) {
    const trimmed = value.trim();
    if (!trimmed || loading) return;
    setSubmittedQuestion(trimmed);
    setQuestion("");
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: trimmed }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to answer");
      setAnswer(payload);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to answer right now.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q");
    if (initial) void ask(initial);
    // Ask once when the page is opened with a query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <main className="shell"><aside className="sidebar" aria-label="Workspace navigation"><div className="brand"><span className="brand-mark">K</span><span>KnowledgeDesk</span></div><div className="workspace-switcher"><span className="workspace-dot" /> Acme workspace <span className="chevron">⌄</span></div><nav className="nav-list"><Link className="nav-item" href="/"><span>⌂</span> Overview</Link><Link className="nav-item active" href="/ask"><span>✦</span> Ask Desk</Link><Link className="nav-item" href="/documents"><span>▤</span> Documents <b>4</b></Link><a className="nav-item" href="/#activity"><span>◌</span> Activity</a></nav><div className="sidebar-footer"><div className="usage-label"><span>Workspace storage</span><span>62%</span></div><div className="usage-bar"><span /></div><p>18.4 GB of 30 GB used</p><div className="profile"><span className="avatar">JV</span><span><strong>Jahnavi V.</strong><small>Owner</small></span><span className="more">•••</span></div></div></aside><section className="chat-shell chat-content"><header className="chat-header"><Link href="/" className="back-link">← KnowledgeDesk</Link><div><p className="eyebrow">ASK DESK</p><h1>Workspace chat</h1></div><span className="chat-status">Source-grounded</span></header><section className="chat-panel"><div className="chat-intro"><span className="chat-orb">✦</span><div><h2>Ask about your documents</h2><p>I’ll only answer when the workspace contains supporting evidence. Greetings and unrelated questions are safely declined.</p></div></div><div className="chat-thread"><div className="chat-message user-message">{submittedQuestion || "What can I ask?"}</div><div className={`chat-message assistant-message ${answer.grounded === false ? "guardrail-message" : ""}`}><div className="message-label">KNOWLEDGEDESK · {loading ? "SEARCHING" : answer.mode === "guardrail-refusal" ? "GUARDRAIL" : "ANSWER"}</div><h2>{loading ? "Checking workspace sources…" : answer.title}</h2><p>{loading ? "" : answer.body}</p>{answer.citations.length > 0 && <div className="chat-citations">{answer.citations.map((citation) => <details key={`${citation.label}-${citation.page}`}><summary>{citation.label} <small>{citation.page}</small></summary><p>“{citation.excerpt}”</p></details>)}</div>}</div></div>{error && <p className="chat-error">{error}</p>}<form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void ask(); }}><input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about incident response, releases, onboarding…" aria-label="Question"/><button type="submit" disabled={!question.trim() || loading}>{loading ? "Searching…" : "Ask Desk"}</button></form><p className="chat-note">Answers are limited to the seeded workspace sources. No unsupported facts are invented.</p></section></section></main>;
}

