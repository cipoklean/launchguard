'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { EXAMPLE_POOL } from '@/lib/constants'

export default function Home() {
  const [v, setV] = useState('')
  const router = useRouter()
  const go = (a: string) => a.trim() && router.push(`/grade/${a.trim()}`)
  return (
    <div className="home">
      <section className="intro">
        <h1>Is this launch fair and safe for me?</h1>
        <p className="muted">
          Paste a Meteora bonding-curve token. LaunchGuard reads its launch rules straight from Solana and gives you a grade
          from A to F, in everyday words.
        </p>
      </section>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault()
          go(v)
        }}
      >
        <label className="small muted" htmlFor="addr">Pool address or token mint (devnet)</label>
        <input id="addr" className="input" placeholder="e.g. 6WVF…wTVH" value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" spellCheck={false} />
        <div className="row wrap-row">
          <button className="btn" type="submit" disabled={!v.trim()}>Grade it</button>
          {EXAMPLE_POOL && (
            <button className="btn ghost" type="button" onClick={() => go(EXAMPLE_POOL)}>Try an example</button>
          )}
        </div>
      </form>
      <section className="grid4">
        <div className="card mini"><b>📈 Price curve</b><span className="muted small">How far up the price ladder it is, and who holds the tokens.</span></div>
        <div className="card mini"><b>🎓 Graduation</b><span className="muted small">The finish line, and where the money goes after.</span></div>
        <div className="card mini"><b>🛡️ Fees</b><span className="muted small">What you pay, and whether launch bots pay extra.</span></div>
        <div className="card mini"><b>🔒 Locks</b><span className="muted small">Whether the pool’s money can be pulled out.</span></div>
      </section>
      <div className="card cta">
        <div>
          <b>Launching your own token?</b>
          <p className="muted small">Launch on devnet with fair defaults in one wallet signature, then see your own grade.</p>
        </div>
        <Link className="btn" href="/launch">Launch on devnet</Link>
      </div>
    </div>
  )
}
