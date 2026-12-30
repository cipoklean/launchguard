// Small line icons (24px grid, 1.75 stroke). Pure presentation.
type Name = 'curve' | 'graduation' | 'fees' | 'locks' | 'check' | 'alert' | 'drop' | 'chevron' | 'arrow' | 'rocket' | 'external'

const P: Record<Name, React.ReactNode> = {
  curve: (
    <>
      <path d="M4 19c5 0 7.5-2.5 9.5-7S17 5 20 5" />
      <path d="M4 5v14h16" />
    </>
  ),
  graduation: (
    <>
      <path d="M2.5 9.5L12 5l9.5 4.5L12 14 2.5 9.5z" />
      <path d="M6.5 11.6v4.2c0 1.4 2.5 2.7 5.5 2.7s5.5-1.3 5.5-2.7v-4.2" />
      <path d="M21.5 9.5v5" />
    </>
  ),
  fees: (
    <>
      <path d="M12 3l7 3v5.5c0 4.2-2.9 7.8-7 9.5-4.1-1.7-7-5.3-7-9.5V6l7-3z" />
      <path d="M9 12.5l2 2 4-4.5" />
    </>
  ),
  locks: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
      <path d="M12 14.5v2.5" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  alert: (
    <>
      <path d="M12 4l9 16H3l9-16z" />
      <path d="M12 10v4" />
      <path d="M12 17.2v.1" />
    </>
  ),
  drop: <path d="M12 3.5c3.5 4.2 6 7.6 6 10.5a6 6 0 0 1-12 0c0-2.9 2.5-6.3 6-10.5z" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  arrow: (
    <>
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </>
  ),
  rocket: (
    <>
      <path d="M14 4c3 0 6 3 6 6-2.5 3.5-6 6.5-9 7.5L6.5 13C7.5 10 10.5 6.5 14 4z" />
      <path d="M6.5 13L4 14l2 4 4-2 1-1.5" />
      <circle cx="14.5" cy="9.5" r="1.5" />
    </>
  ),
  external: (
    <>
      <path d="M14 5h5v5" />
      <path d="M19 5l-8 8" />
      <path d="M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" />
    </>
  ),
}

export default function Icon({ name, size = 20, className }: { name: Name; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {P[name]}
    </svg>
  )
}

export type IconName = Name
