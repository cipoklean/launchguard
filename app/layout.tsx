import type { Metadata, Viewport } from 'next'
import './globals.css'
import WalletProviders from '@/components/WalletProviders'
import Header from '@/components/Header'

export const metadata: Metadata = {
  title: 'LaunchGuard: is this token launch fair and safe for me?',
  description:
    'Paste a Meteora bonding-curve token. Get an A–F grade in plain English: price curve, graduation, fees and liquidity locks. Devnet.',
  openGraph: { title: 'LaunchGuard', description: 'A–F safety grades for Meteora DBC token launches, in plain English.' },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b0d12' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProviders>
          <Header />
          <main className="wrap">{children}</main>
          <footer className="foot muted small">
            Built for Meteora Shipmas · Devnet only, play money · Not financial advice ·{' '}
            <a className="link" href="https://github.com/cipoklean/launchguard" target="_blank" rel="noreferrer">GitHub</a>
          </footer>
        </WalletProviders>
      </body>
    </html>
  )
}
