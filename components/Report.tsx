'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { fetchLaunch, type LaunchData } from '@/lib/fetch'
import { gradeLaunch, type GradeReport, type Letter } from '@/lib/grade'
import { explorerAddress, explorerTx } from '@/lib/constants'
import BuyButton from './BuyButton'

const COLORS: Record<Letter, string> = { A: '#2ee59d', B: '#9be15d', C: '#f7c948', D: '#ff9f43', F: '#ff5c7a' }

async function load(address: string): Promise<LaunchData> {
  try {
    return await fetchLaunch(address)
  } catch (e: any) {
    // fall back to the server (helps when the public RPC blocks the browser)
    const r = await fetch(`/api/grade?address=${encodeURIComponent(address)}`)
    const j = await r.json()
    if (!r.ok) throw new Error(j.error || e?.message || 'Could not load this launch')
    return j.data
  }
}

export default function Report({ address, initial, justLaunchedTx }: { address: string; initial?: LaunchData | null; justLaunchedTx?: string }) {
  const [data, setData] = useState<LaunchData | null>(initial ?? null)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(!initial)

  const refresh = useCallback(async () => {
    setLoading(true)
    setErr(null)
    try {
      setData(await load(address))
    } catch (e: any) {
      setErr(e?.message || String(e))
    } finally {
      setLoading(false)
    }
  }, [address])

  useEffect(() => {
    if (!initial) refresh()
  }, [initial, refresh])

  if (loading && !data) return <div className="card center muted">Reading the launch from Solana devnet…</div>
  if (err && !data)
    return (
      <div className="card">
        <p className="bad">Couldn’t grade that: {err}</p>
        <p className="muted small">Paste a Meteora DBC pool address or the token’s mint address (devnet).</p>
        <button className="btn ghost" onClick={refresh}>Try again</button>
      </div>
    )
  if (!data) return null
  const g: GradeReport = gradeLaunch(data)
  const c = COLORS[g.letter]
  return (
    <div className="report">
      {justLaunchedTx && (
        <div className="card success">
          <b>🎉 Launched on devnet!</b>
          <a href={explorerTx(justLaunchedTx)} target="_blank" rel="noreferrer" className="link break">
            View transaction on Solana Explorer ↗
          </a>
        </div>
      )}
      <div className="card hero" style={{ ['--g' as any]: c }}>
        <div className="ring">
          <span>{g.letter}</span>
        </div>
        <div className="herotext">
          <div className="tok">
            {data.name || 'Unnamed token'}{data.symbol && <span className="muted">{'\u00a0'}${data.symbol}</span>}
          </div>
          <p className="verdict">{g.verdict}</p>
          <div className="score muted small">Safety score {g.score}/100 · {Math.round(data.progress * 100)}% to graduation</div>
        </div>
      </div>

      <div className="progress">
        <div className="bar" style={{ width: `${Math.max(2, data.progress * 100)}%`, background: c }} />
      </div>

      <div className="card">
        <h3>Who this suits</h3>
        <ul className="plain">{g.suits.map((s) => <li key={s}>✅ {s}</li>)}</ul>
        {g.watchOut.length > 0 && (
          <>
            <h3 className="mt">Watch out</h3>
            <ul className="plain">{g.watchOut.map((s) => <li key={s}>⚠️ {s}</li>)}</ul>
          </>
        )}
      </div>

      {g.cards.map((card) => (
        <details className="card mech" key={card.key} open>
          <summary>
            <span className="memoji">{card.emoji}</span>
            <span className="mtitle">{card.title}</span>
            <span className="badge" style={{ background: COLORS[card.letter] }}>{card.letter}</span>
          </summary>
          <p className="headline">{card.headline}</p>
          <ul className="plain dots">{card.points.map((p) => <li key={p}>{p}</li>)}</ul>
          <div className="nums">
            {card.numbers.map((n) => (
              <div key={n.label}>
                <span className="muted small">{n.label}</span>
                <b>{n.value}</b>
              </div>
            ))}
          </div>
        </details>
      ))}

      {!data.isMigrated && <BuyButton pool={data.pool} onDone={refresh} />}

      <div className="card small muted addr">
        <div>Pool <a className="link" href={explorerAddress(data.pool)} target="_blank" rel="noreferrer">{data.pool}</a></div>
        <div>Token <a className="link" href={explorerAddress(data.mint)} target="_blank" rel="noreferrer">{data.mint}</a></div>
        <div suppressHydrationWarning>Read from Solana devnet at {new Date(data.fetchedAt).toLocaleString('en-GB', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'medium' })} UTC · <button className="linkbtn" onClick={refresh}>{loading ? 'refreshing…' : 'refresh'}</button></div>
        <div className="mt">How the grade works: 4 launch rules are scored 0–100 (curve & supply 20%, graduation 20%, fees 25%, liquidity lock 35%). One very weak rule caps the grade at C. <Link className="link" href="/about">More</Link></div>
      </div>
    </div>
  )
}
