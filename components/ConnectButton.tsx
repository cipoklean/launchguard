'use client'
import dynamic from 'next/dynamic'

// The wallet button touches window, so render it only in the browser.
const WalletMultiButton = dynamic(
  async () => (await import('@solana/wallet-adapter-react-ui')).WalletMultiButton,
  { ssr: false, loading: () => <button className="btn" disabled>Loading wallet…</button> },
)

export default function ConnectButton() {
  return <WalletMultiButton />
}
