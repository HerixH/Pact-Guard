"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useAccount } from "wagmi";

const VISITOR_KEY = "pactguard-visitor";

function visitorId() {
  const existing = window.localStorage.getItem(VISITOR_KEY);
  if (existing) return existing;
  const next = crypto.randomUUID();
  window.localStorage.setItem(VISITOR_KEY, next);
  return next;
}

function visibleText(target: Element): string {
  const clone = target.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(".hidden, .sm\\:hidden, [hidden], [aria-hidden='true']").forEach((node) => node.remove());
  return (clone.textContent || "").replace(/\s+/g, " ").trim();
}

function send(body: Record<string, string>) {
  const payload = JSON.stringify(body);
  if (navigator.sendBeacon) {
    const blob = new Blob([payload], { type: "application/json" });
    if (navigator.sendBeacon("/api/analytics", blob)) return;
  }
  void fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: true,
  }).catch(() => undefined);
}

export function AnalyticsTracker() {
  const pathname = usePathname();
  const { address } = useAccount();

  useEffect(() => {
    if (!pathname || pathname === "/stats") return;
    send({
      kind: "page_view",
      path: pathname,
      visitorId: visitorId(),
      wallet: address ?? "",
    });
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const path = window.location.pathname;
      if (path === "/stats") return;
      const target = event.target instanceof Element ? event.target.closest("button, a") : null;
      if (!target) return;
      const label = (target.getAttribute("aria-label") || visibleText(target)).replace(/\s+/g, " ").trim();
      if (!label) return;
      send({
        kind: "click",
        path,
        label,
        visitorId: visitorId(),
        wallet: address ?? "",
      });
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [address]);

  return null;
}
