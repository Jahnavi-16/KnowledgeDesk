export type KnowledgeSource = {
  id: string;
  title: string;
  page: string;
  text: string;
};

export const sources: KnowledgeSource[] = [
  { id: "security", title: "Security handbook", page: "p. 14", text: "The incident lead owns coordination, creates an incident channel, and sends stakeholder updates every 30 minutes." },
  { id: "release", title: "Release checklist", page: "p. 6", text: "Every production incident requires a documented follow-up and a written post-incident review within two business days." },
  { id: "onboarding", title: "Client onboarding playbook", page: "p. 4", text: "The delivery lead confirms scope, success criteria, and the communication channel before implementation begins." },
  { id: "support", title: "Support escalation guide", page: "p. 9", text: "Critical customer issues are acknowledged within 15 minutes and escalated to the on-call engineer when impact is confirmed." },
];

export function retrieve(question: string) {
  const queryTokens = new Set(question.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const ranked = sources
    .map((source) => ({ source, score: (source.title + " " + source.text).toLowerCase().match(/[a-z0-9]+/g)?.reduce((total, token) => total + (queryTokens.has(token) ? 1 : 0), 0) ?? 0 }))
    .sort((a, b) => b.score - a.score);
  const selected = ranked.filter((item) => item.score > 0).slice(0, 2).map((item) => item.source);
  return { selected: selected.length ? selected : sources.slice(0, 2), grounded: selected.length > 0 };
}

