import { NextResponse } from "next/server";

type KnowledgeSource = {
  id: string;
  title: string;
  page: string;
  text: string;
};

const sources: KnowledgeSource[] = [
  { id: "security", title: "Security handbook", page: "p. 14", text: "The incident lead owns coordination, creates an incident channel, and sends stakeholder updates every 30 minutes." },
  { id: "release", title: "Release checklist", page: "p. 6", text: "Every production incident requires a documented follow-up and a written post-incident review within two business days." },
  { id: "onboarding", title: "Client onboarding playbook", page: "p. 4", text: "The delivery lead confirms scope, success criteria, and the communication channel before implementation begins." },
  { id: "support", title: "Support escalation guide", page: "p. 9", text: "Critical customer issues are acknowledged within 15 minutes and escalated to the on-call engineer when impact is confirmed." },
];

function tokens(value: string) {
  return value.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const question = typeof body.question === "string" ? body.question.trim() : "";

  if (question.length < 3) {
    return NextResponse.json({ error: "Ask a question with at least three characters." }, { status: 400 });
  }

  const queryTokens = new Set(tokens(question));
  const ranked = sources
    .map((source) => ({
      source,
      score: tokens(`${source.title} ${source.text}`).reduce((total, token) => total + (queryTokens.has(token) ? 1 : 0), 0),
    }))
    .sort((a, b) => b.score - a.score);

  const selected = ranked.filter((item) => item.score > 0).slice(0, 2).map((item) => item.source);
  const citations = (selected.length ? selected : sources.slice(0, 2)).map((source) => ({
    label: source.title,
    page: source.page,
    excerpt: source.text,
  }));

  const isIncidentQuestion = /incident|production|outage|escalat|critical/i.test(question);
  const answer = isIncidentQuestion
    ? "Create an incident channel, assign an incident lead, and acknowledge the alert within 15 minutes. The lead coordinates mitigation, keeps stakeholders updated every 30 minutes, and schedules a written post-incident review within two business days."
    : "The strongest matching guidance is shown below. Review the cited passages before acting, and ask a more specific question if you need a narrower answer.";

  return NextResponse.json({
    title: question,
    body: answer,
    citations,
    grounded: selected.length > 0,
    mode: "free-demo-retrieval",
  });
}

