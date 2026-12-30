'use client'
import { useState } from 'react'
import { useWallet } from '@solana/wallet-adapter-react'
import { prepareBuy } from '@/lib/buy'
import { sendAndConfirm } from '@/lib/send'
import { explorerTx } from '@/lib/constants'
import ConnectButton from './ConnectButton'

export default function BuyButton({ pool, onDone }: { pool: string; onDone: () => void }) {
  const { publicKey, signTransaction } = useWallet()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string; sig?: string } | null>(null)
  const [amt, setAmt] = useState('0.05')

  async function buy() {
    if (!publicKey || !signTransaction) return
    setBusy(true)
    setMsg(null)
    try {
      const sol = Math.min(1, Math.max(0.001, Number(amt) || 0.05))
      const b = await prepareBuy({ wallet: publicKey.toBase58(), pool, sol })
      const signed = await signTransaction(b.tx)
      const sig = await sendAndConfirm(signed, b.blockhash, b.lastValidBlockHeight)
      setMsg({ ok: true, text: `Bought about ${Math.round(b.expectedTokens).toLocaleString()} tokens for ${sol} devnet SOL.`, sig })
      setTimeout(onDone, 1500)
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message?.includes('User rejected') ? 'You cancelled in the wallet.' : e?.message || String(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <h3>Buy a little (devnet)</h3>
      <p className="muted small">Moves the price curve with play money so you can watch the grade card change.</p>
      {publicKey ? (
        <div className="row">
          <input className="input short" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="SOL amount" />
          <span className="muted">SOL</span>
          <button className="btn" disabled={busy} onClick={buy}>{busy ? 'Buying…' : 'Buy'}</button>
        </div>
      ) : (
        <ConnectButton />
      )}
      {msg && (
        <p className={msg.ok ? 'good small' : 'bad small'}>
          {msg.text}{' '}
          {msg.sig && <a className="link" href={explorerTx(msg.sig)} target="_blank" rel="noreferrer">Explorer ↗</a>}
        </p>
      )}
    </div>
  )
}
