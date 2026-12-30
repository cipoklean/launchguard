'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { EXAMPLE_POOL } from '@/lib/constants'
import Icon, { type IconName } from '@/components/Icon'

const RULES: { icon: IconName; title: string; weight: string; text: string }[] = [
  { icon: 'curve', title: 'Price curve', weight: '20%', text: 'How far up the price ladder it is, and who holds the tokens.' },
  { icon: 'graduation', title: 'Graduation', weight: '20%', text: 'The finish line, and where the money goes after.' },
  { icon: 'fees', title: 'Fees', weight: '25%', text: 'What you pay, and whether launch bots pay extra.' },
  { icon: 'locks', title: 'Locks', weight: '35%', text: 'Whether the pool’s money can be pulled out.' },
]

export default function Home() {
  const [v, setV] = useState('')
  const router = useRouter()
  const go = (a: string) => a.trim() && router.push(`/grade/${a.trim()}`)
  return (
    <div className="home">
      <div className="homehero">
        <section className="intro enter">
          <p className="eyebrow">Meteora launch checker · Devnet</p>
          <h1>
            Is this launch <span className="glow-text">fair and safe</span> for me?
          </h1>
          <p className="lede">
            Paste a Meteora bonding-curve token. LaunchGuard reads its launch rules straight from Solana and gives you a grade
            from A to F, in everyday words.
          </p>
        </section>
        <form
          className="card search enter d1"
          onSubmit={(e) => {
            e.preventDefault()
            go(v)
          }}
        >
          <label className="fieldlabel" htmlFor="addr">Pool address or token mint</label>
          <input id="addr" className="input mono" placeholder="e.g. 6WVF…wTVH" value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" spellCheck={false} />
          <div className="actions">
            <button className="btn" type="submit" disabled={!v.trim()}>
              Grade it <Icon name="arrow" size={18} />
            </button>
            {EXAMPLE_POOL && (
              <button className="btn ghost" type="button" onClick={() => go(EXAMPLE_POOL)}>Try an example</button>
            )}
          </div>
        </form>
      </div>

      <section className="rules enter d2" aria-label="What gets graded">
        <h2 className="sectionlabel">Four rules, one grade</h2>
        <div className="grid4">
          {RULES.map((r) => (
            <div className="tile" key={r.title}>
              <div className="tilehead">
                <span className="iconchip"><Icon name={r.icon} size={18} /></span>
                <span className="weight">{r.weight}</span>
              </div>
              <b>{r.title}</b>
              <span className="muted small">{r.text}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="card cta enter d3">
        <div>
          <b>Launching your own token?</b>
          <p className="muted small">Launch on devnet with fair defaults in one wallet signature, then see your own grade.</p>
        </div>
        <Link className="btn secondary" href="/launch">
          <Icon name="rocket" size={18} /> Launch on devnet
        </Link>
      </div>
    </div>
  )
}
