import { NextResponse } from "next/server";
import { answerQuestion } from "../../../lib/ai";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const question = typeof body.question === "string" ? body.question.trim() : "";

  if (question.length < 3) {
    return NextResponse.json({ error: "Ask a question with at least three characters." }, { status: 400 });
  }

  return NextResponse.json(await answerQuestion(question));
}
