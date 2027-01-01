"use client";

import { useEffect, useState } from "react";
import { useAccount, useSignMessage } from "wagmi";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { Button, Field } from "@/components/ui";
import { clickName, pageName, rangeName } from "@/lib/analytics-display";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { signedBody } from "@/lib/sign";

type Range = "24h" | "7d" | "all";

type Point = { at: string; pageViews: number; visitors: number; clicks: number };

type Stats = {
  range: Range;
  pageViews: number;
  clicks: number;
  visitors: number;
  pages: { path: string; count: number }[];
  buttons: { label: string; path: string; count: number }[];
  series: Point[];
};

const ranges: { id: Range; label: string }[] = [
  { id: "24h", label: "24 hours" },
  { id: "7d", label: "7 days" },
  { id: "all", label: "All time" },
];

const TOKEN_KEY = "pactguard-stats-token";

export default function StatsPage() {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [range, setRange] = useState<Range>("7d");
  const [stats, setStats] = useState<Stats | null>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function loadWithToken(nextRange = range, nextToken = token) {
    const access = nextToken.trim();
    if (!access) {
      setNotice("Enter the access token.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const data = await postJson<Stats>("/api/analytics/read", { range: nextRange, token: access });
      sessionStorage.setItem(TOKEN_KEY, access);
      setToken(access);
      setStats(data);
      setRange(nextRange);
    } catch (error) {
      sessionStorage.removeItem(TOKEN_KEY);
      setStats(null);
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function loadWithWallet(nextRange = range) {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      const payload = { range: nextRange };
      const signed = await signedBody(signMessageAsync, "read-analytics", address, payload);
      const data = await postJson<Stats>("/api/analytics/read", { ...payload, ...signed });
      setStats(data);
      setRange(nextRange);
    } catch (error) {
      setStats(null);
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function load(nextRange = range) {
    const saved = sessionStorage.getItem(TOKEN_KEY);
    if (saved) {
      await loadWithToken(nextRange, saved);
      return;
    }
    await loadWithWallet(nextRange);
  }

  useEffect(() => {
    const saved = sessionStorage.getItem(TOKEN_KEY);
    if (!saved) return;
    setToken(saved);
    void loadWithToken("7d", saved);
    // Open saved token once on first visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="mx-auto max-w-4xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Stats</h1>
      <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">
        Private traffic for this app. See how many people opened pages, how many different visitors came, and which buttons they clicked.
      </p>

      {!stats ? (
        <div className="mt-8 grid gap-3">
          <MaterialCard highlight>
            <p className="text-lg font-semibold text-white">Enter the access token</p>
            <p className="mt-2 text-sm leading-6 text-zinc-400">This page is private. The access token opens these stats.</p>
            <form
              className="mt-6 grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void loadWithToken();
              }}
            >
              <Field
                label="Access token"
                type="password"
                autoComplete="off"
                value={token}
                placeholder="Paste the access token"
                onChange={(event) => setToken(event.target.value)}
              />
              <Button disabled={busy} type="submit">
                {busy ? "Reading stats…" : "Open stats"}
              </Button>
            </form>
          </MaterialCard>

          {!address ? (
            <MaterialCard>
              <p className="text-lg font-semibold text-white">Or connect the owner wallet</p>
              <p className="mt-2 text-sm leading-6 text-zinc-400">Connect the wallet that can read these stats, then sign.</p>
              <div className="mt-6">
                <WalletButton className="w-full" label="Connect wallet" />
              </div>
            </MaterialCard>
          ) : (
            <MaterialCard>
              <p className="text-lg font-semibold text-white">Or sign with the owner wallet</p>
              <div className="mt-4">
                <Button disabled={busy} variant="ghost" onClick={() => void loadWithWallet()}>
                  {busy ? "Reading stats…" : "Sign to open stats"}
                </Button>
              </div>
            </MaterialCard>
          )}
        </div>
      ) : (
        <MaterialCard highlight className="mt-8">
          <p className="text-sm leading-6 text-zinc-400">Showing {rangeName(range).toLowerCase()}.</p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {ranges.map((item) => (
              <Button key={item.id} variant={range === item.id ? "primary" : "ghost"} disabled={busy} onClick={() => void load(item.id)}>
                {item.label}
              </Button>
            ))}
          </div>
          <div className="mt-4">
            <Button disabled={busy} onClick={() => void load()}>
              {busy ? "Reading stats…" : "Refresh stats"}
            </Button>
          </div>
        </MaterialCard>
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {stats ? (
        <div className="mt-4 grid gap-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <Stat label="Page views" value={stats.pageViews} hint="Times a page was opened" />
            <Stat label="Visitors" value={stats.visitors} hint="Different browsers that opened the app" />
            <Stat label="Clicks" value={stats.clicks} hint="Buttons and links that were pressed" />
          </div>
          <MaterialCard>
            <p className="text-lg font-semibold text-white">Traffic over time</p>
            <p className="mt-2 text-sm leading-6 text-zinc-400">Each bar is page views. The number under a bar is visitors in that period.</p>
            <TrafficGraph range={stats.range} series={stats.series ?? []} />
          </MaterialCard>
          <MaterialCard>
            <p className="text-lg font-semibold text-white">Most opened pages</p>
            <p className="mt-2 text-sm leading-6 text-zinc-400">Which parts of the app people opened.</p>
            <Rows
              rows={stats.pages.map((row) => ({
                name: pageName(row.path),
                detail: row.path,
                count: row.count,
              }))}
              total={stats.pageViews}
              empty="No page views in this range."
            />
          </MaterialCard>
          <MaterialCard>
            <p className="text-lg font-semibold text-white">Most clicked buttons</p>
            <p className="mt-2 text-sm leading-6 text-zinc-400">Which buttons and links people pressed, and on which page.</p>
            <Rows
              rows={stats.buttons.map((row) => ({
                name: clickName(row.label),
                detail: pageName(row.path),
                count: row.count,
              }))}
              total={stats.clicks}
              empty="No clicks in this range."
            />
          </MaterialCard>
        </div>
      ) : null}
    </main>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-white">{value}</p>
      <p className="mt-2 text-xs leading-5 text-zinc-400">{hint}</p>
    </div>
  );
}

function TrafficGraph({ range, series }: { range: Range; series: Point[] }) {
  if (series.length === 0) return <p className="mt-4 text-sm leading-6 text-zinc-400">No traffic in this range yet.</p>;
  const max = Math.max(1, ...series.map((point) => point.pageViews));
  return (
    <div className="mt-5">
      <div className="flex h-48 items-end gap-1 sm:gap-1.5">
        {series.map((point) => {
          const height = point.pageViews > 0 ? Math.max(12, Math.round((point.pageViews / max) * 148)) : 3;
          return (
            <div key={point.at} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
              <p className="mb-1 text-[10px] font-semibold text-white">{point.pageViews || ""}</p>
              <div
                className="w-full rounded-t-md bg-[#c6f000]"
                style={{ height }}
                title={`${formatTick(point.at, range)}: ${point.pageViews} page views, ${point.visitors} visitors, ${point.clicks} clicks`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1 sm:gap-1.5">
        {series.map((point, index) => (
          <div key={point.at} className="min-w-0 flex-1 text-center">
            <p className="truncate text-[10px] text-zinc-500">{showTick(index, series.length) ? formatTick(point.at, range) : ""}</p>
            <p className="text-[10px] text-zinc-400">{point.visitors || ""}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function showTick(index: number, length: number): boolean {
  if (length <= 8) return true;
  if (index === 0 || index === length - 1) return true;
  const step = length > 16 ? 4 : 2;
  return index % step === 0;
}

function formatTick(value: string, range: Range): string {
  const date = new Date(value);
  if (range === "24h") return date.toLocaleTimeString([], { hour: "numeric" });
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function Rows({
  rows,
  total,
  empty,
}: {
  rows: { name: string; detail: string; count: number }[];
  total: number;
  empty: string;
}) {
  if (rows.length === 0) return <p className="mt-3 text-sm leading-6 text-zinc-400">{empty}</p>;
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="mt-4 grid gap-3">
      {rows.map((row) => {
        const share = total > 0 ? Math.round((row.count / total) * 100) : 0;
        return (
          <li key={`${row.name}-${row.detail}`}>
            <div className="flex items-start justify-between gap-3 text-sm leading-6">
              <span className="min-w-0">
                <span className="block font-semibold text-white">{row.name}</span>
                <span className="block break-all text-xs text-zinc-500">{row.detail}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-semibold text-white">{row.count}</span>
                <span className="block text-xs text-zinc-500">{share}%</span>
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#c6f000]" style={{ width: `${Math.round((row.count / max) * 100)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
