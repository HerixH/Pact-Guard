import type { ReactNode } from "react";

export function MaterialCard({
  children,
  highlight = false,
  className = "",
}: {
  children: ReactNode;
  highlight?: boolean;
  className?: string;
}) {
  if (highlight) {
    return (
      <div className={`h-full rounded-[22px] bg-[#c8ff3a] p-px shadow-[0_24px_80px_rgba(0,0,0,0.45)] ${className}`}>
        <div className="flex h-full flex-col rounded-[21px] bg-[#141816] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-6">{children}</div>
      </div>
    );
  }

  return (
    <div
      className={`flex h-full flex-col rounded-[22px] border border-white/10 bg-[#141816] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-6 ${className}`}
    >
      {children}
    </div>
  );
}
