import type { ReactNode } from "react";

export function InfoPage({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">{eyebrow}</p>
      <h1 className="mt-3 font-display text-[clamp(2.4rem,8vw,4.25rem)] uppercase leading-[0.9] text-white">{title}</h1>
      <div className="mt-8 grid gap-8 text-sm leading-6 text-zinc-300">{children}</div>
    </main>
  );
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-semibold text-white">{title}</h2>
      <div className="mt-2 grid gap-3">{children}</div>
    </section>
  );
}
