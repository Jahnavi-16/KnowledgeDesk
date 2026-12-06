import { retrieve, type KnowledgeSource } from "./knowledge";
import { searchPersistentChunks } from "./supabase";

export type Answer = {
  title: string;
  body: string;
  citations: { label: string; page: string; excerpt: string }[];
  grounded: boolean;
  mode: string;
  fallback?: boolean;
  providerError?: string;
};

function redactSensitive(text: string) {
  return text.split(/\r?\n/).filter((line) => !/(?:@|\+?\d[\d\s().-]{7,}|linkedin\.com|github\.com)/i.test(line)).join(" ")
    .replace(/\S+@\S+|https?:\/\/\S+|\+?\d[\d\s().-]{7,}/gi, "")
    .replace(/\s{2,}/g, " ").trim();
}

function focusedExcerpt(text: string, question?: string) {
  text = redactSensitive(text);
  if (!question) return text;
  const tokens = new Set(question.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const sentences = text.split(/(?<=[.!?])\s+|\s+•\s+/).map((part) => part.trim()).filter(Boolean);
  const matching = sentences.filter((sentence) => (sentence.toLowerCase().match(/[a-z0-9]+/g) ?? []).some((token) => tokens.has(token)));
  return (matching.length ? matching.slice(0, 3).join(" ") : text).slice(0, 520);
}

function citationData(selected: KnowledgeSource[], question?: string) {
  return selected.map(({ title, page, text }) => {
    const excerpt = focusedExcerpt(text, question);
    const lineCount = Math.max(1, Math.min(3, excerpt.split(/(?<=[.!?])\s+/).length));
    return { label: title, page: page === "Uploaded file" ? `extracted lines 1–${lineCount}` : page, excerpt };
  });
}

function demoAnswer(question: string, selected: KnowledgeSource[], grounded: boolean): Answer {
  const isIncidentQuestion = /incident|production|outage|escalat|critical/i.test(question);
  const citations = citationData(selected, question);
  return {
    title: question,
    body: isIncidentQuestion
      ? "Create an incident channel, assign an incident lead, and acknowledge the alert within 15 minutes. The lead coordinates mitigation, keeps stakeholders updated every 30 minutes, and schedules a written post-incident review within two business days."
      : selected.some((source) => /^(Lines|Excerpt)/.test(source.page))
        ? /skill/i.test(question)
          ? `Jahnavi’s documented skills include ${citations[0]?.excerpt ?? "the skills listed in the uploaded resume."}`
          : /experience|work|background/i.test(question)
            ? `Jahnavi’s documented experience includes ${citations[0]?.excerpt ?? "the experience described in the uploaded resume."}`
            : `The uploaded document indicates ${citations[0]?.excerpt ?? "a matching passage in the resume."}`
        : "The strongest matching guidance is shown below. Review the cited passages before acting, and ask a more specific question if you need a narrower answer.",
    citations, grounded, mode: "free-demo-retrieval",
  };
}

function prompt(question: string, selected: KnowledgeSource[]) {
  const context = selected.map((source) => `[${source.title}, ${source.page}] ${redactSensitive(source.text)}`).join("\n");
  return `Answer the question using only the source context below. If the context does not support an answer, say you could not find that in the workspace. Keep the answer concise and do not invent policy.\n\nQuestion: ${question}\n\nSource context:\n${context}`;
}

async function ollama(question: string, selected: KnowledgeSource[]) {
  const baseUrl = process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434";
  const model = process.env.OLLAMA_MODEL ?? "llama3.2:3b";
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/chat`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, stream: false, messages: [{ role: "user", content: prompt(question, selected) }] }),
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
  const data = await response.json() as { message?: { content?: string } };
  if (!data.message?.content) throw new Error("Ollama returned no answer");
  return data.message.content;
}

async function gemini(question: string, selected: KnowledgeSource[]) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not configured");
  const model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt(question, selected) }] }], generationConfig: { temperature: 0.2 } }),
  });
  if (!response.ok) throw new Error(`Gemini returned ${response.status}`);
  const data = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
  if (!text) throw new Error("Gemini returned no answer");
  return text;
}

export async function answerQuestion(question: string): Promise<Answer> {
  if (/(what does (this app|the app|this|it|knowledgedesk|the system) do|what is (this app|the app|this|knowledgedesk)|how does (this app|knowledgedesk) work|what can you do)/i.test(question)) {
    return { title: question, body: "KnowledgeDesk is a private workspace for asking questions about team documents. It retrieves matching passages, cites the source and page, and declines to invent an answer when the workspace has no supporting evidence.", citations: [], grounded: true, mode: "product-help" };
  }
  const local = retrieve(question);
  let selected = local.selected;
  let grounded = local.grounded;
  try {
    const persistent = await searchPersistentChunks(question);
    if (persistent.length) {
      const persistentSources: KnowledgeSource[] = persistent.map((chunk) => ({ id: chunk.document_id, title: chunk.documents?.title ?? "Uploaded document", page: chunk.content.split(/\r?\n/).length > 1 ? `Lines 1–${chunk.content.split(/\r?\n/).length}` : `Excerpt ${chunk.chunk_index + 1}`, text: chunk.content }));
      // Prefer uploaded workspace content exclusively when it matches. This prevents
      // unrelated seeded demo citations from appearing beside a resume answer.
      selected = persistentSources;
      grounded = true;
    }
  } catch { /* local demo retrieval remains available when persistence is unavailable */ }
  if (/^(hi|hello|hey|hiya|good morning|good afternoon|good evening)[!.?\s]*$/i.test(question)) {
    return { title: question, body: "I’m KnowledgeDesk. Ask me about the documents in this workspace, such as incident response, releases, onboarding, or support escalation.", citations: [], grounded: false, mode: "guardrail-refusal" };
  }
  if (!grounded) {
    return { title: question, body: "I couldn’t find support for that in the workspace documents. Try asking about incident response, release reviews, client onboarding, or support escalation.", citations: [], grounded: false, mode: "guardrail-refusal" };
  }
  const provider = (process.env.AI_PROVIDER ?? "demo").toLowerCase();
  if (provider === "demo") return demoAnswer(question, selected, grounded);
  try {
    const body = provider === "ollama" ? await ollama(question, selected) : provider === "gemini" ? await gemini(question, selected) : undefined;
    if (!body) return demoAnswer(question, selected, grounded);
    return { title: question, body, citations: citationData(selected, question), grounded, mode: `free-${provider}` };
  } catch (error) {
    const providerError = error instanceof Error ? error.message : "Gemini request failed";
    console.error("AI provider failed:", providerError);
    return { ...demoAnswer(question, selected, grounded), mode: "demo-fallback", fallback: true, providerError };
  }
}

