export type ExaSource = {
  title: string;
  url: string;
};

type ExaResult = {
  title?: string;
  url?: string;
  text?: string;
  highlights?: string[];
  summary?: string;
};

function apiKey(): string {
  return process.env.EXA_API_KEY?.trim() ?? "";
}

export function exaConfigured(): boolean {
  return apiKey().length > 0;
}

export function publicUrls(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s<>"')\]]+/gi) ?? [];
  const urls: string[] = [];
  for (const raw of found) {
    const cleaned = raw.replace(/[.,;:!?]+$/, "");
    try {
      const url = new URL(cleaned);
      if (url.protocol !== "http:" && url.protocol !== "https:") continue;
      if (isPrivateHost(url.hostname)) continue;
      if (!urls.includes(url.toString())) urls.push(url.toString());
    } catch {
      continue;
    }
    if (urls.length >= 5) break;
  }
  return urls;
}

export async function readPages(urls: string[]): Promise<{ sources: ExaSource[]; excerpt: string }> {
  if (!exaConfigured() || urls.length === 0) return { sources: [], excerpt: "" };
  const results = await exaPost("/contents", {
    urls,
    text: { maxCharacters: 2500 },
    highlights: true,
    maxAgeHours: 24,
  });
  return pack(results);
}

export async function searchPublic(query: string): Promise<{ sources: ExaSource[]; excerpt: string }> {
  const clean = query.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!exaConfigured() || clean.length < 3) return { sources: [], excerpt: "" };
  const results = await exaPost("/search", {
    query: clean,
    type: "auto",
    numResults: 5,
    contents: { highlights: true, text: { maxCharacters: 1200 } },
  });
  return pack(results);
}

export async function evidenceWithPages(evidence: string): Promise<{ text: string; sources: ExaSource[] }> {
  const pages = await readPages(publicUrls(evidence));
  if (!pages.excerpt) return { text: evidence, sources: pages.sources };
  return {
    text: `${evidence}\n\nPages read from the submitted links:\n${pages.excerpt}`,
    sources: pages.sources,
  };
}

async function exaPost(path: "/search" | "/contents", body: unknown): Promise<ExaResult[]> {
  try {
    const response = await fetch(`https://api.exa.ai${path}`, {
      method: "POST",
      headers: {
        "x-api-key": apiKey(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { results?: ExaResult[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}

function pack(results: ExaResult[]): { sources: ExaSource[]; excerpt: string } {
  const sources: ExaSource[] = [];
  const blocks: string[] = [];
  for (const result of results) {
    const url = typeof result.url === "string" ? result.url : "";
    if (!url) continue;
    const title = result.title?.trim() || url;
    sources.push({ title, url });
    const snippet = (result.highlights?.join(" ") || result.summary || result.text || "").trim().slice(0, 1800);
    if (snippet) blocks.push(`${title}\n${url}\n${snippet}`);
  }
  return { sources, excerpt: blocks.join("\n\n") };
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host === "127.0.0.1" || host === "::1") return true;
  if (/^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  return false;
}
