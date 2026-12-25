import type { ReactNode } from "react";

export function MaterialCard({
  children,
  highlight = false,
  compact = false,
  className = "",
}: {
  children: ReactNode;
  highlight?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const pad = compact ? "p-2.5 sm:p-3" : "p-4 sm:p-6";
  if (highlight) {
    return (
      <div className={`h-full rounded-2xl bg-[#c6f000] p-px shadow-[0_24px_80px_rgba(0,0,0,0.45)] sm:rounded-[22px] ${className}`}>
        <div className={`flex h-full flex-col rounded-[15px] bg-[#141816] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:rounded-[21px] ${pad}`}>{children}</div>
      </div>
    );
  }

  return (
    <div
      className={`flex h-full flex-col border border-white/10 bg-[#141816] shadow-[0_24px_80px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] rounded-2xl ${pad} ${className}`}
    >
      {children}
    </div>
  );
}
