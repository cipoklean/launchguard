import Link from 'next/link'

function Mark() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="lgm" x1="4" y1="28" x2="28" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="0.55" stopColor="#ff4f7b" />
          <stop offset="1" stopColor="#ff9a3c" />
        </linearGradient>
      </defs>
      <path d="M16 2.5l11 4.6v8.3c0 6.6-4.6 12.2-11 14.1C9.6 27.6 5 22 5 15.4V7.1l11-4.6z" fill="url(#lgm)" />
      <path d="M10.5 19.5l9-9M13 22l8-8M11 15.5l5.5-5.5" stroke="#0c0716" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export default function Header() {
  return (
    <header className="hdr">
      <div className="hdrin">
        <Link href="/" className="brand" aria-label="LaunchGuard home">
          <Mark />
          <span className="brandname">LaunchGuard</span>
          <span className="pill">devnet</span>
        </Link>
        <nav>
          <Link href="/">Grade</Link>
          <Link href="/launch">Launch</Link>
        </nav>
      </div>
    </header>
  )
}
