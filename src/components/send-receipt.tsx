"use client";

import { useState } from "react";
import { useAccount } from "wagmi";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";

export function SendReceipt({ txHash }: { txHash: string }) {
  const { address } = useAccount();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function send() {
    if (!address) {
      setNotice("Connect the wallet that sent or received this payment.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const result = await postJson<{ detail: string }>("/api/pay/receipt", { txHash, wallet: address });
      setNotice(result.detail);
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => void send()}
        className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:border-[#c6f000]/50 disabled:opacity-40"
      >
        {busy ? "Sending receipt…" : "Send receipt via email"}
      </button>
      {notice ? <p className="mt-2 text-xs leading-5 text-zinc-300">{notice}</p> : null}
    </div>
  );
}
