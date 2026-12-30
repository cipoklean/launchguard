'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { fetchLaunch, type LaunchData } from '@/lib/fetch'
import { gradeLaunch, type GradeReport, type Letter } from '@/lib/grade'
import { explorerAddress, explorerTx } from '@/lib/constants'
import BuyButton from './BuyButton'
import Icon from './Icon'

const COLORS: Record<Letter, string> = { A: '#3ee6a8', B: '#b7e35a', C: '#ffc94d', D: '#ff8a3d', F: '#ff4d6d' }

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

  if (loading && !data)
    return (
      <div className="card loading" role="status" aria-live="polite">
        <div className="orbit" aria-hidden="true"><span /></div>
        <b>Reading the launch from Solana devnet…</b>
        <span className="muted small">This takes a few seconds.</span>
      </div>
    )
  if (err && !data)
    return (
      <div className="card errorcard" role="alert">
        <span className="iconchip bad"><Icon name="alert" size={18} /></span>
        <b>Couldn’t grade that</b>
        <p className="small muted break">{err}</p>
        <p className="small muted">Paste a Meteora DBC pool address or the token’s mint address (devnet).</p>
        <div className="actions">
          <button className="btn ghost" onClick={refresh}>Try again</button>
          <Link className="btn ghost" href="/">Grade another</Link>
        </div>
      </div>
    )
  if (!data) return null
  const g: GradeReport = gradeLaunch(data)
  const c = COLORS[g.letter]
  const pct = Math.round(data.progress * 100)
  return (
    <div className="report">
      {justLaunchedTx && (
        <div className="card success enter">
          <span className="iconchip good"><Icon name="check" size={18} /></span>
          <div>
            <b>Launched on devnet</b>
            <a href={explorerTx(justLaunchedTx)} target="_blank" rel="noreferrer" className="link extlink">
              View transaction on Solana Explorer <Icon name="external" size={14} />
            </a>
          </div>
        </div>
      )}
      <div className="reportgrid">
        <aside className="reportside">
          <section className="hero" style={{ ['--g' as any]: c, ['--score' as any]: g.score }} aria-label={`Grade ${g.letter}, safety score ${g.score} out of 100`}>
            <div className="ring" aria-hidden="true">
              <div className="ringglow" />
              <span className="letter">{g.letter}</span>
            </div>
            <div className="scoreline">
              <span className="scorenum">{g.score}</span>
              <span className="muted">/100 safety score</span>
            </div>
            <div className="tok">
              {data.name || 'Unnamed token'}
              {data.symbol && <span className="sym">{'\u00a0'}${data.symbol}</span>}
            </div>
            <p className="verdict">{g.verdict}</p>
          </section>

          <div className="gradbar">
            <div className="gradbar-top">
              <span className="small muted">Road to graduation</span>
              <span className="small mono">{pct}%</span>
            </div>
            <div className="progress">
              <div className="bar" style={{ width: `${Math.max(2, data.progress * 100)}%` }} />
            </div>
          </div>
        </aside>

        <div className="reportmain">
          <div className="card">
            <h3>Who this suits</h3>
            <ul className="plain marks">
              {g.suits.map((s) => (
                <li key={s}><span className="mark good"><Icon name="check" size={14} /></span>{s}</li>
              ))}
            </ul>
            {g.watchOut.length > 0 && (
              <>
                <h3 className="mt">Watch out</h3>
                <ul className="plain marks">
                  {g.watchOut.map((s) => (
                    <li key={s}><span className="mark warn"><Icon name="alert" size={14} /></span>{s}</li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <h2 className="sectionlabel">The four launch rules</h2>
          <div className="mechgrid">
            {g.cards.map((card) => (
              <details className="card mech" key={card.key} open style={{ ['--g' as any]: COLORS[card.letter] }}>
                <summary>
                  <span className="iconchip"><Icon name={card.key} size={18} /></span>
                  <span className="mtitle">{card.title}</span>
                  <span className="badge">{card.letter}</span>
                  <Icon name="chevron" size={18} className="chev" />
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
          </div>

          {!data.isMigrated && <BuyButton pool={data.pool} onDone={refresh} />}

          <div className="card small muted addr">
            <div className="addrrow"><span className="addrkey">Pool</span><a className="link mono" href={explorerAddress(data.pool)} target="_blank" rel="noreferrer">{data.pool}</a></div>
            <div className="addrrow"><span className="addrkey">Token</span><a className="link mono" href={explorerAddress(data.mint)} target="_blank" rel="noreferrer">{data.mint}</a></div>
            <div suppressHydrationWarning className="mt">Read from Solana devnet at {new Date(data.fetchedAt).toLocaleString('en-GB', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'medium' })} UTC · <button className="linkbtn" onClick={refresh}>{loading ? 'refreshing…' : 'refresh'}</button></div>
            <div className="mt">How the grade works: 4 launch rules are scored 0–100 (curve & supply 20%, graduation 20%, fees 25%, liquidity lock 35%). One very weak rule caps the grade at C. <Link className="link" href="/about">More</Link></div>
          </div>
        </div>
      </div>
    </div>
  )
}
