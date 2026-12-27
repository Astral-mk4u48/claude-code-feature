export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="1" y="1" width="30" height="30" rx="7" fill="currentColor" />
      <path
        d="M11 9.5v13M11 16h5.5a4 4 0 0 0 4-4V9.5"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="11" cy="9.5" r="2" fill="#FFFFFF" />
      <circle cx="11" cy="22.5" r="2" fill="#FFFFFF" />
      <circle cx="20.5" cy="9.5" r="2" fill="#FFFFFF" />
      <path d="M18.5 21h5M21 18.5v5" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}
