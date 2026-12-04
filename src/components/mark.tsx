export function Mark({ className = "h-14 w-14" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M24 3.5 40.5 9.2v13.4c0 9.7-6.6 16.6-16.5 20.4C14.1 39.2 7.5 32.3 7.5 22.6V9.2L24 3.5Z"
        fill="none"
        stroke="#c8ff3a"
        strokeWidth="2.4"
      />
      <rect x="16.5" y="13.5" width="15" height="19" rx="1.8" fill="none" stroke="#f5f5f7" strokeWidth="2" />
      <path d="M20 19h8M20 23h8M20 27h5.5" stroke="#c8ff3a" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="33" cy="30" r="1.7" fill="#c8ff3a" />
      <circle cx="37.2" cy="34.2" r="1.35" fill="#c8ff3a" />
      <path d="M33.5 30.7 36.5 33.5" stroke="#c8ff3a" strokeWidth="1.4" />
    </svg>
  );
}
