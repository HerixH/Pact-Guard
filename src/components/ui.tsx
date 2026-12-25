import type { ButtonHTMLAttributes, ReactNode, TextareaHTMLAttributes, InputHTMLAttributes } from "react";

const variants = {
  primary: "bg-[#c6f000] text-black hover:bg-[#e4ff5e]",
  lime: "bg-[#c6f000] text-black hover:bg-[#e4ff5e]",
  ghost: "border border-white/15 bg-white/5 text-white hover:bg-white/10",
  danger: "border border-orange-300/30 bg-orange-400/10 text-orange-100 hover:bg-orange-400/20",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition max-sm:w-full sm:py-3 disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">{label}</span>
      <input
        {...props}
        className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-[#c6f000]/70 sm:px-4 sm:py-3"
      />
      {hint ? <span className="mt-2 block text-xs text-zinc-500">{hint}</span> : null}
    </label>
  );
}

export function TextArea({
  label,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">{label}</span>
      <textarea
        {...props}
        className="min-h-24 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-[#c6f000]/70 sm:min-h-32 sm:px-4 sm:py-3"
      />
    </label>
  );
}

export function IconBadge({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#c6f000]/50 bg-black/40 text-[#c6f000] sm:h-20 sm:w-20">
      {children}
    </div>
  );
}
