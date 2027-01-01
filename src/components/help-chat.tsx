"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { postJson } from "@/lib/client-api";

type Turn = { role: "user" | "assistant"; text: string };

const starters = ["How does escrow work?", "Who can release a milestone?", "Is this mainnet USDC?"];

export function HelpChat() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([
    { role: "assistant", text: "I am Herix. Ask me how PactGuard escrow, Pay, Verify, Risk, Reputation, or Card works." },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = endRef.current?.parentElement;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, [turns, open, busy]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    const history = turns
      .filter((turn) => turn.text)
      .slice(-6)
      .map((turn) => ({ role: turn.role, text: turn.text.slice(0, 1200) }));
    setTurns((current) => [...current, { role: "user", text }]);
    setDraft("");
    setBusy(true);
    try {
      const data = await postJson<{ answer: string }>("/api/help", { question: text, history });
      setTurns((current) => [...current, { role: "assistant", text: data.answer }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Herix could not answer just now.";
      setTurns((current) => [...current, { role: "assistant", text: message }]);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(draft);
  }

  return (
    <div className="no-print">
      {open ? (
        <section
          className="fixed inset-x-5 bottom-[calc(5.15rem+env(safe-area-inset-bottom))] z-[60] flex max-h-[min(26.5rem,calc(100dvh-10rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141816] shadow-2xl md:inset-x-auto md:right-6 md:bottom-6 md:max-h-[min(34rem,calc(100dvh-8.5rem))] md:w-[24rem]"
          aria-label="Herix help chat"
        >
          <header className="flex items-center justify-between gap-3 border-b border-white/10 px-3 py-2 md:px-4 md:py-3">
            <div>
              <p className="text-sm font-semibold text-white">Herix</p>
              <p className="text-[11px] text-zinc-400 md:text-xs">PactGuard help</p>
            </div>
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 text-white md:h-9 md:w-9"
              aria-label="Close Herix"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </header>
          <div className="flex-1 space-y-2 overflow-y-auto px-3 py-2 md:space-y-3 md:px-4 md:py-3">
            {turns.map((turn, index) => (
              <div key={`${turn.role}-${index}`} className={`flex ${turn.role === "user" ? "justify-end" : "justify-start"}`}>
                <p
                  className={`max-w-[85%] rounded-2xl px-2.5 py-1.5 text-[13px] leading-5 md:px-3 md:py-2 md:text-sm md:leading-6 ${
                    turn.role === "user" ? "bg-[#c6f000] text-black" : "bg-white/5 text-zinc-200"
                  }`}
                >
                  {turn.text}
                </p>
              </div>
            ))}
            {busy ? <p className="text-xs text-zinc-500">Herix is checking the platform notes…</p> : null}
            <div ref={endRef} />
          </div>
          {turns.length < 3 ? (
            <div className="flex flex-wrap gap-1.5 px-3 pb-2 md:gap-2 md:px-4">
              {starters.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-zinc-300 md:px-3 md:text-xs"
                  onClick={() => void ask(starter)}
                >
                  {starter}
                </button>
              ))}
            </div>
          ) : null}
          <form className="flex items-end gap-2 border-t border-white/10 p-2.5 md:p-3" onSubmit={onSubmit}>
            <label className="sr-only" htmlFor="herix-question">
              Ask Herix
            </label>
            <textarea
              id="herix-question"
              rows={1}
              value={draft}
              maxLength={500}
              placeholder="Ask about PactGuard"
              className="min-h-10 flex-1 resize-none rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-[13px] text-white outline-none placeholder:text-zinc-600 focus:border-[#c6f000]/70 md:min-h-11 md:py-2.5 md:text-sm"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void ask(draft);
                }
              }}
            />
            <button
              type="submit"
              disabled={busy || draft.trim().length < 2}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#c6f000] px-3 text-[13px] font-semibold text-black disabled:opacity-40 md:h-11 md:px-4 md:text-sm"
            >
              Send
            </button>
          </form>
        </section>
      ) : null}
      {open ? null : (
        <button
          type="button"
          className="fixed right-3 bottom-[calc(5.15rem+env(safe-area-inset-bottom))] z-[60] inline-flex h-10 items-center gap-1.5 rounded-full bg-[#c6f000] px-3 text-xs font-semibold text-black shadow-lg md:right-6 md:bottom-6 md:h-12 md:gap-2 md:px-4 md:text-sm"
          aria-expanded={false}
          aria-label="Ask Herix"
          onClick={() => setOpen(true)}
        >
          <ChatIcon />
          Ask Herix
        </button>
      )}
    </div>
  );
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 md:h-5 md:w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 6.5h14v9.2H9.2L5 19.2V6.5Z" strokeLinejoin="round" />
    </svg>
  );
}
