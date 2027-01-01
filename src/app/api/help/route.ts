import { NextResponse } from "next/server";
import { z } from "zod";
import { allowHelp, answerHelp, HELP_AGENT } from "@/lib/help";
import { toErrorResponse } from "@/lib/http";

const turnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(4000),
});

const bodySchema = z.object({
  question: z.string().trim().min(2, "Ask a question about PactGuard.").max(500),
  history: z.array(turnSchema).max(40).default([]),
});

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!allowHelp(ip)) {
      return NextResponse.json({ error: "Herix needs a short pause. Try again in a few minutes." }, { status: 429 });
    }

    const body = bodySchema.parse(await request.json());
    const answer = await answerHelp(body.question, body.history.slice(-8));
    if (!answer) {
      return NextResponse.json({
        available: false,
        agent: HELP_AGENT,
        answer: "Herix cannot reach the answer service right now. Open About, Terms, or the page for the product you are using.",
      });
    }

    return NextResponse.json({ available: true, agent: HELP_AGENT, answer });
  } catch (error) {
    return toErrorResponse(error);
  }
}
