import { NextResponse } from "next/server";
import { z } from "zod";
import { completeJson } from "@/lib/ai";
import { assertSignature } from "@/lib/auth";
import { searchPublic } from "@/lib/exa";
import { toErrorResponse } from "@/lib/http";
import { fitAmounts, formatUsdc, parseUsdc } from "@/lib/usdc";

const bodySchema = z.object({
  description: z.string().trim().min(10, "Describe the deal in at least a sentence").max(4000),
  budget: z.string().trim().min(1),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

const modelSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  milestones: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string().default(""),
        criteria: z.string().min(1),
        amount: z.coerce.number().positive(),
      }),
    )
    .min(1)
    .max(10),
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const budget = parseUsdc(body.budget);
    await assertSignature("structure", body.wallet, body.nonce, { description: body.description, budget: body.budget }, body.signature);

    const web = await searchPublic(body.description);
    const model = await completeJson(
      "You structure freelance agreements for escrow. amount is USDC. Use 2 to 5 milestones. criteria is the acceptance test. Do not include payment instructions.",
      `Budget USDC: ${body.budget}\n\n${body.description}${web.excerpt ? `\n\nPublic pages related to this brief:\n${web.excerpt}` : ""}`,
      {
        type: "object",
        properties: {
          title: { type: "string" },
          summary: { type: "string" },
          milestones: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                description: { type: "string" },
                criteria: { type: "string" },
                amount: { type: "number" },
              },
              required: ["title", "criteria", "amount"],
            },
          },
        },
        required: ["title", "summary", "milestones"],
      },
    );

    if (!model) {
      return NextResponse.json({
        available: false,
        message: "Automated structuring is unavailable. Add the milestones yourself.",
      });
    }

    const parsed = modelSchema.parse(model);
    const amounts = fitAmounts(
      parsed.milestones.map((milestone) => milestone.amount),
      budget,
    );

    return NextResponse.json({
      available: true,
      title: parsed.title,
      summary: parsed.summary,
      milestones: parsed.milestones.map((milestone, index) => ({
        title: milestone.title,
        description: milestone.description,
        criteria: milestone.criteria,
        amount: formatUsdc(amounts[index]),
      })),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
