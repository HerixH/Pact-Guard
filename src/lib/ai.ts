export async function completeJson(system: string, user: string): Promise<unknown | null> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;

  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error("The model could not structure this request");
  }

  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("The model returned an empty response");
  return JSON.parse(stripFence(content));
}

function stripFence(content: string): string {
  return content.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
}
