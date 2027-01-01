import { NextResponse } from "next/server";
import { z } from "zod";
import { isAnalyticsToken, isAnalyticsWallet } from "@/lib/analytics";
import { assertSignature, AuthError } from "@/lib/auth";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const rangeSchema = z.enum(["24h", "7d", "all"]).default("7d");

const tokenSchema = z.object({
  range: rangeSchema,
  token: z.string(),
});

const walletSchema = z.object({
  range: rangeSchema,
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

function since(range: "24h" | "7d" | "all"): Date | undefined {
  if (range === "all") return undefined;
  const hours = range === "24h" ? 24 : 24 * 7;
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

type Bucket = { at: string; pageViews: number; visitors: number; clicks: number; visitorIds: Set<string> };

function bucketMs(range: "24h" | "7d" | "all", first: Date, last: Date): number {
  if (range === "24h") return 60 * 60 * 1000;
  if (range === "7d") return 24 * 60 * 60 * 1000;
  const span = Math.max(last.getTime() - first.getTime(), 1);
  if (span <= 2 * 24 * 60 * 60 * 1000) return 60 * 60 * 1000;
  if (span <= 60 * 24 * 60 * 60 * 1000) return 24 * 60 * 60 * 1000;
  return 7 * 24 * 60 * 60 * 1000;
}

function startOfBucket(date: Date, size: number): number {
  return Math.floor(date.getTime() / size) * size;
}

function buildSeries(
  range: "24h" | "7d" | "all",
  events: { kind: string; visitorId: string; createdAt: Date }[],
) {
  const now = new Date();
  const first = events[0]?.createdAt ?? since(range) ?? now;
  const size = bucketMs(range, first, now);
  const start = startOfBucket(range === "all" ? first : (since(range) ?? first), size);
  const end = startOfBucket(now, size);
  const buckets = new Map<number, Bucket>();
  for (let at = start; at <= end; at += size) {
    buckets.set(at, { at: new Date(at).toISOString(), pageViews: 0, visitors: 0, clicks: 0, visitorIds: new Set() });
  }
  for (const event of events) {
    const key = startOfBucket(event.createdAt, size);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (event.kind === "page_view") {
      bucket.pageViews += 1;
      bucket.visitorIds.add(event.visitorId);
    }
    if (event.kind === "click") bucket.clicks += 1;
  }
  return [...buckets.values()].map((bucket) => ({
    at: bucket.at,
    pageViews: bucket.pageViews,
    visitors: bucket.visitorIds.size,
    clicks: bucket.clicks,
  }));
}

async function readStats(range: "24h" | "7d" | "all") {
  const createdAt = since(range);
  const where = createdAt ? { createdAt: { gte: createdAt } } : {};
  const [pageViews, clicks, visitors, pages, buttons, events] = await Promise.all([
    prisma.analyticsEvent.count({ where: { ...where, kind: "page_view" } }),
    prisma.analyticsEvent.count({ where: { ...where, kind: "click" } }),
    prisma.analyticsEvent.findMany({
      where: { ...where, kind: "page_view" },
      distinct: ["visitorId"],
      select: { visitorId: true },
    }),
    prisma.analyticsEvent.groupBy({
      by: ["path"],
      where: { ...where, kind: "page_view" },
      _count: { path: true },
      orderBy: { _count: { path: "desc" } },
      take: 12,
    }),
    prisma.analyticsEvent.groupBy({
      by: ["label", "path"],
      where: { ...where, kind: "click", label: { not: "" } },
      _count: { label: true },
      orderBy: { _count: { label: "desc" } },
      take: 12,
    }),
    prisma.analyticsEvent.findMany({
      where,
      select: { kind: true, visitorId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return {
    range,
    pageViews,
    clicks,
    visitors: visitors.length,
    pages: pages.map((row) => ({ path: row.path, count: row._count.path })),
    buttons: buttons.map((row) => ({ label: row.label, path: row.path, count: row._count.label })),
    series: buildSeries(range, events),
  };
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    if (raw && typeof raw === "object" && "token" in raw) {
      const body = tokenSchema.parse(raw);
      if (!isAnalyticsToken(body.token)) throw new AuthError("This page is private");
      return NextResponse.json(await readStats(body.range));
    }
    const body = walletSchema.parse(raw);
    const payload = { range: body.range };
    const signer = await assertSignature("read-analytics", body.wallet, body.nonce, payload, body.signature);
    if (!isAnalyticsWallet(signer)) throw new AuthError("This page is private");
    return NextResponse.json(await readStats(body.range));
  } catch (error) {
    return toErrorResponse(error);
  }
}
