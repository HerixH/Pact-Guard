"use client";

export function PrintReceipt() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:border-[#c6f000]/50"
    >
      Print receipt
    </button>
  );
}
