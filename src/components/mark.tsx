export function Mark({ className = "h-14 w-14" }: { className?: string }) {
  return <img src="/brand/mark-links.svg" alt="" className={className} />;
}

export function Logo({ className = "h-10 w-auto" }: { className?: string }) {
  return <img src="/brand/lockup-dark.svg" alt="PactGuard" className={className} />;
}
