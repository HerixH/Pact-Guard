function apiKey(): string {
  return process.env.EXA_API_KEY?.trim() ?? "";
}

export async function completeJson(
  system: string,
  user: string,
  outputSchema: Record<string, unknown>,
): Promise<unknown | null> {
  const key = apiKey();
  if (!key) return null;

  try {
    const response = await fetch("https://api.exa.ai/answer", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: user.slice(0, 8000),
        systemPrompt: system,
        outputSchema,
        text: false,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { answer?: unknown };
    if (data.answer && typeof data.answer === "object") return data.answer;
    if (typeof data.answer === "string") return JSON.parse(stripFence(data.answer));
    return null;
  } catch {
    return null;
  }
}

function stripFence(content: string): string {
  return content.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
}
