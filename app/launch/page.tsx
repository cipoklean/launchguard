'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { LAMPORTS_PER_SOL } from '@solana/web3.js'
import ConnectButton from '@/components/ConnectButton'
import { prepareLaunch, FAIR_DEFAULTS } from '@/lib/launch'
import { sendAndConfirm } from '@/lib/send'
import { FAUCET_URL, explorerTx } from '@/lib/constants'
import Icon from '@/components/Icon'

type Step = 'idle' | 'building' | 'signing' | 'sending' | 'done' | 'error'

export default function LaunchPage() {
  const router = useRouter()
  const { connection } = useConnection()
  const { publicKey, signTransaction, wallets } = useWallet()
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')
  const [image, setImage] = useState('')
  const [threshold, setThreshold] = useState(String(FAIR_DEFAULTS.migrationQuoteThresholdSol))
  const [balance, setBalance] = useState<number | null>(null)
  const [step, setStep] = useState<Step>('idle')
  const [error, setError] = useState('')
  const [sig, setSig] = useState('')
  const [pool, setPool] = useState('')
  const [isMobile, setIsMobile] = useState(false)
  const [here, setHere] = useState('')

  useEffect(() => {
    setIsMobile(/Android|iPhone|iPad/i.test(navigator.userAgent))
    setHere(window.location.href)
  }, [])

  useEffect(() => {
    if (!publicKey) return setBalance(null)
    let stop = false
    const tick = () =>
      connection
        .getBalance(publicKey)
        .then((b) => !stop && setBalance(b / LAMPORTS_PER_SOL))
        .catch(() => {})
    tick()
    const id = setInterval(tick, 10000)
    return () => {
      stop = true
      clearInterval(id)
    }
  }, [publicKey, connection])

  const hasInjected = wallets.some((w) => w.readyState === 'Installed')
  const validSymbol = /^[A-Za-z0-9]{1,10}$/.test(symbol)
  const canLaunch = !!publicKey && name.trim().length > 0 && validSymbol && step !== 'building' && step !== 'signing' && step !== 'sending'

  async function launch() {
    if (!publicKey || !signTransaction) return
    setError('')
    setStep('building')
    try {
      const origin = window.location.origin
      let uri = `${origin}/api/meta?n=${encodeURIComponent(name.trim())}&s=${encodeURIComponent(symbol)}`
      if (image.trim() && /^https?:\/\//.test(image.trim())) {
        const withImg = `${uri}&i=${encodeURIComponent(image.trim())}`
        uri = withImg.length <= 160 ? withImg : uri
      }
      const t = Math.min(1000, Math.max(1, Number(threshold) || FAIR_DEFAULTS.migrationQuoteThresholdSol))
      const p = await prepareLaunch({ wallet: publicKey.toBase58(), name: name.trim(), symbol: symbol.toUpperCase(), uri, migrationQuoteThresholdSol: t })
      setPool(p.pool)
      setStep('signing')
      // 1) your wallet signs (one approval)
      const signed = await signTransaction(p.tx)
      // 2) the two brand-new accounts (launch settings + token mint) sign in the browser
      signed.sign([p.configKeypair, p.mintKeypair])
      setStep('sending')
      const s = await sendAndConfirm(signed, p.blockhash, p.lastValidBlockHeight)
      setSig(s)
      setStep('done')
      setTimeout(() => router.push(`/grade/${p.pool}?tx=${s}`), 1200)
    } catch (e: any) {
      const m = e?.message || String(e)
      setError(
        /reject|cancel/i.test(m)
          ? 'You cancelled in the wallet. Nothing was sent.'
          : /insufficient|0x1\b|debit an account/i.test(m)
            ? 'Not enough devnet SOL. Get some free from the faucet and try again.'
            : m,
      )
      setStep('error')
    }
  }

  const enc = encodeURIComponent
  const phantomLink = here ? `https://phantom.app/ul/browse/${enc(here)}?ref=${enc(new URL(here).origin)}` : '#'
  const solflareLink = here ? `https://solflare.com/ul/v1/browse/${enc(here)}?ref=${enc(new URL(here).origin)}` : '#'

  return (
    <div className="launch">
      <section className="intro enter">
        <p className="eyebrow">Launch · Devnet</p>
        <h1>Launch a <span className="glow-text">fair token</span> on devnet</h1>
        <p className="lede">One wallet signature creates the launch rules and your token on Meteora’s bonding curve. Play money only.</p>
      </section>

      <div className="launchgrid">
        <div className="launchmain">
          <div className="card note">
            <div className="notehead">
              <span className="iconchip amber"><Icon name="drop" size={18} /></span>
              <b>You need a little devnet SOL (free)</b>
            </div>
            <p className="small">
              Launching costs about 0.03 devnet SOL. Set your wallet to <b>Devnet</b> (Phantom: Settings → Developer Settings →
              Testnet Mode → Solana Devnet), then get free SOL at{' '}
              <a className="link" href={FAUCET_URL} target="_blank" rel="noreferrer">faucet.solana.com</a>.
            </p>
            {publicKey && (
              <p className="small">
                Your address: <code className="break mono">{publicKey.toBase58()}</code>{' '}
                <button className="linkbtn" onClick={() => navigator.clipboard?.writeText(publicKey.toBase58())}>copy</button>
                <br />
                Devnet balance: <b>{balance == null ? '…' : `${balance.toFixed(3)} SOL`}</b>
                {balance != null && balance < 0.05 && <span className="bad"> (too low, use the faucet)</span>}
              </p>
            )}
          </div>

          {!publicKey && isMobile && !hasInjected && (
            <div className="card">
              <b>On your phone?</b>
              <p className="small muted">Open this page inside your wallet app’s browser, then connect.</p>
              <div className="row wrap-row">
                <a className="btn" href={phantomLink}>Open in Phantom</a>
                <a className="btn ghost" href={solflareLink}>Open in Solflare</a>
              </div>
            </div>
          )}

          <div className="card step">
            <div className="row between">
              <div className="stephead"><span className="stepnum">1</span><b>Connect wallet</b></div>
              <ConnectButton />
            </div>
          </div>

          <div className="card step">
            <div className="stephead"><span className="stepnum">2</span><b>Your token</b></div>
            <label className="small muted" htmlFor="n">Name</label>
            <input id="n" className="input" maxLength={32} placeholder="Owerri Farm Harvest" value={name} onChange={(e) => setName(e.target.value)} />
            <label className="small muted" htmlFor="s">Symbol (letters/numbers, max 10)</label>
            <input id="s" className="input" maxLength={10} placeholder="HARVEST" value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} />
            {symbol && !validSymbol && <p className="bad small">Use only letters and numbers.</p>}
            <label className="small muted" htmlFor="i">Image URL (optional)</label>
            <input id="i" className="input" inputMode="url" placeholder="https://…/logo.png" value={image} onChange={(e) => setImage(e.target.value)} />
            <details className="adv">
              <summary className="small muted">Advanced</summary>
              <label className="small muted" htmlFor="t">Graduation finish line (devnet SOL)</label>
              <input id="t" className="input short" inputMode="decimal" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
            </details>
          </div>
        </div>

        <aside className="launchside">
          <div className="card">
            <div className="stephead"><span className="stepnum">3</span><b>Fair-launch rules, built in</b></div>
            <ul className="plain rulelist small">
              <li><Icon name="fees" size={18} /><span>Anti-bot fee: starts at {FAIR_DEFAULTS.startingFeeBps / 100}% and slides to {FAIR_DEFAULTS.endingFeeBps / 100}% over {FAIR_DEFAULTS.feeDurationSeconds / 60} minutes.</span></li>
              <li><Icon name="curve" size={18} /><span>{(FAIR_DEFAULTS.totalSupply / 1e9).toFixed(0)} billion tokens, no team stash. Everyone buys from the same price curve.</span></li>
              <li><Icon name="graduation" size={18} /><span>Graduates to a Meteora DAMM v2 pool at {Number(threshold) || FAIR_DEFAULTS.migrationQuoteThresholdSol} SOL raised, no cut taken.</span></li>
              <li><Icon name="locks" size={18} /><span>100% of the graduated pool’s liquidity locked forever. Token name & image can’t be changed.</span></li>
            </ul>
          </div>

          <button className="btn big" disabled={!canLaunch} onClick={launch}>
            {step === 'building' ? 'Preparing…' : step === 'signing' ? 'Approve in your wallet…' : step === 'sending' ? 'Launching on devnet…' : 'Launch on devnet'}
          </button>
          {!publicKey && <p className="small muted center">Connect a wallet to launch.</p>}

          {error && (
            <div className="card errorcard" role="alert">
              <span className="iconchip bad"><Icon name="alert" size={18} /></span>
              <p className="bad break">{error}</p>
            </div>
          )}
          {step === 'done' && sig && (
            <div className="card success">
              <span className="iconchip good"><Icon name="check" size={18} /></span>
              <b>Launched!</b>
              <a className="link break mono small" href={explorerTx(sig)} target="_blank" rel="noreferrer">{explorerTx(sig)}</a>
              <p className="small muted">Opening your grade report… (pool {pool})</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
