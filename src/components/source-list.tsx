export function SourceList({ sources }: { sources?: { title: string; url: string }[] }) {
  if (!sources?.length) return null;
  return (
    <div className="mt-4 grid gap-2">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Pages read</p>
      {sources.map((source) => (
        <a
          key={source.url}
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="break-all text-sm text-[#c6f000] underline-offset-4 hover:underline"
        >
          {source.title}
        </a>
      ))}
    </div>
  );
}
