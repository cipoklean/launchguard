import type { Metadata, Viewport } from 'next'
import './globals.css'
import WalletProviders from '@/components/WalletProviders'
import Header from '@/components/Header'
import { Inter, Space_Grotesk } from 'next/font/google'

const inter = Inter({ subsets: ['latin'], variable: '--font-text', display: 'swap' })
const display = Space_Grotesk({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-display', display: 'swap' })

export const metadata: Metadata = {
  title: 'LaunchGuard: is this token launch fair and safe for me?',
  description:
    'Paste a Meteora bonding-curve token. Get an A–F grade in plain English: price curve, graduation, fees and liquidity locks. Devnet.',
  openGraph: { title: 'LaunchGuard', description: 'A–F safety grades for Meteora DBC token launches, in plain English.' },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0a0612' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      <body>
        <WalletProviders>
          <Header />
          <main className="wrap">{children}</main>
          <footer className="foot">
            <span>Built for Meteora Shipmas</span>
            <span>Devnet only, play money</span>
            <span>Not financial advice</span>
            <a className="link" href="https://github.com/cipoklean/launchguard" target="_blank" rel="noreferrer">GitHub</a>
          </footer>
        </WalletProviders>
      </body>
    </html>
  )
}
