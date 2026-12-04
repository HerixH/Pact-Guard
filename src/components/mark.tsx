export function Mark({ className = "h-14 w-14" }: { className?: string }) {
  return <img src="/brand/mark-links.svg" alt="" className={className} />;
}

export function Logo({ className = "h-10 w-auto" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img src="/brand/lockup-dark.svg" alt="PactGuard" className="logo-on-dark h-full w-auto" />
      <img src="/brand/lockup-light.svg" alt="" aria-hidden="true" className="logo-on-light h-full w-auto" />
    </span>
  );
}
