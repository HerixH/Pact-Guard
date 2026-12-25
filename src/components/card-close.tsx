import Link from "next/link";

export function CardClose({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      aria-label="Close"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 text-white sm:h-11 sm:w-11"
      onClick={onClose}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M6 6 18 18M18 6 6 18" strokeLinecap="round" />
      </svg>
    </button>
  );
}

export function CardOpen({ label, onOpen, home = true }: { label: string; onOpen: () => void; home?: boolean }) {
  const openButton = (
    <button
      type="button"
      className="rounded-2xl border border-[#c6f000]/50 px-4 py-3 text-sm font-semibold text-[#c6f000]"
      onClick={onOpen}
    >
      {label}
    </button>
  );
  if (!home) {
    return (
      <button
        type="button"
        className="mt-4 w-full rounded-2xl border border-[#c6f000]/50 px-4 py-3 text-sm font-semibold text-[#c6f000]"
        onClick={onOpen}
      >
        {label}
      </button>
    );
  }
  return (
    <div className="mt-8 grid gap-3 sm:grid-cols-2">
      <Link href="/" className="flex items-center justify-center rounded-2xl border border-white/15 px-4 py-4 text-sm font-semibold text-white">
        Home
      </Link>
      {openButton}
    </div>
  );
}
