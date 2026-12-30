import Link from 'next/link'

export default function Header() {
  return (
    <header className="hdr">
      <Link href="/" className="brand">
        <span className="logo">🛡️</span>
        <span>LaunchGuard</span>
        <span className="pill">devnet</span>
      </Link>
      <nav>
        <Link href="/">Grade</Link>
        <Link href="/launch">Launch</Link>
      </nav>
    </header>
  )
}
