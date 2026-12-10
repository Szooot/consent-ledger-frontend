export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path
        d="M32 5 L53 12.5 V30 C53 44.5 44 53.5 32 59 C20 53.5 11 44.5 11 30 V12.5 Z"
        fill="none"
        stroke="var(--neutral-1)"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <g
        stroke="var(--accent-1)"
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="32" cy="24" r="6.5" />
        <path d="M32 30.5 V47 M32 40 H38.5 M32 47 H37" />
      </g>
    </svg>
  );
}
