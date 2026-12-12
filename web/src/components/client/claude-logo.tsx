export function ClaudeLogo({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16.927 2.28a1.02 1.02 0 0 0-1.9.34l-1.92 6.08-2.97-5.64a1.02 1.02 0 0 0-1.84.88l2.74 5.76-5.58-3.13a1.02 1.02 0 0 0-1.1 1.71l5.26 3.63-6.33.54a1.02 1.02 0 0 0 .17 2.03l6.33-.54-4.53 4.5a1.02 1.02 0 1 0 1.44 1.45l4.53-4.5-.55 6.32a1.02 1.02 0 0 0 2.03.18l.55-6.33 3.63 5.26a1.02 1.02 0 1 0 1.71-1.1l-3.13-5.58 5.76 2.74a1.02 1.02 0 0 0 .88-1.84l-5.64-2.97 6.08-1.92a1.02 1.02 0 0 0-.34-1.95l-6.28 1.24 4.18-4.82a1.02 1.02 0 0 0-.16-1.45Z"
        fill="#D97757"
      />
    </svg>
  );
}
