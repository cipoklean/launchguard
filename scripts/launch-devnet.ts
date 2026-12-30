/**
 * LaunchGuard CLI fallback: launch a fair DBC token on DEVNET with a local keypair,
 * then print the tx, explorer link and the LaunchGuard grade.
 *
 *   npx tsx scripts/launch-devnet.ts --keypair ./devnet-keypair.json --name "My Token" --symbol MYT [--image https://...] [--buy 0.1]
 *   [--site https://your-launchguard-url] [--uri https://.../metadata.json]
 *
 * Devnet only. Never point this at a wallet that holds real money.
 */
import { readFileSync } from 'node:fs'
import { Keypair } from '@solana/web3.js'
import { prepareLaunch } from '../lib/launch'
import { prepareBuy } from '../lib/buy'
import { sendAndConfirm } from '../lib/send'
import { fetchLaunch } from '../lib/fetch'
import { gradeLaunch } from '../lib/grade'
import { RPC_URL, explorerTx, explorerAddress } from '../lib/constants'

function arg(name: string, def?: string) {
  const i = process.argv.indexOf(`--${name}`)
  return i > -1 ? process.argv[i + 1] : def
}

const keypairPath = arg('keypair', process.env.KEYPAIR || './devnet-keypair.json')!
const name = arg('name', 'LaunchGuard Test')!
const symbol = arg('symbol', 'LGT')!
const image = arg('image', '')!
const siteArg = arg('site', process.env.LAUNCHGUARD_URL || '')
const site = (siteArg || 'https://raw.githubusercontent.com/cipoklean/launchguard/main/public').replace(/\/$/, '')
const buy = Number(arg('buy', '0'))
if (!RPC_URL.includes('devnet') && !process.env.LAUNCHGUARD_I_KNOW) {
  console.error('Refusing: RPC is not devnet.')
  process.exit(1)
}

const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keypairPath, 'utf8'))))
const wallet = kp.publicKey.toBase58()
const uriArg = arg('uri', '')
const uri =
  uriArg ||
  (siteArg
    ? `${site}/api/meta?n=${encodeURIComponent(name)}&s=${encodeURIComponent(symbol)}${image ? `&i=${encodeURIComponent(image)}` : ''}`
    : `${site}/meta/lgfair.json`) // no site given: generic LaunchGuard metadata hosted on GitHub

console.log(`Wallet:  ${wallet}`)
console.log(`Token:   ${name} ($${symbol})`)
const p = await prepareLaunch({ wallet, name, symbol, uri: uri.length <= 160 ? uri : `${site}/api/meta?n=${encodeURIComponent(name.slice(0, 20))}&s=${encodeURIComponent(symbol)}` })
p.tx.sign([kp]) // the "wallet" signs first, exactly like Phantom does in the web app
p.tx.sign([p.configKeypair, p.mintKeypair]) // then the two fresh keys
const sig = await sendAndConfirm(p.tx, p.blockhash, p.lastValidBlockHeight)
console.log(`\nLaunched in ONE transaction.`)
console.log(`Tx:      ${sig}`)
console.log(`Explorer ${explorerTx(sig)}`)
console.log(`Pool:    ${p.pool}  ${explorerAddress(p.pool)}`)
console.log(`Mint:    ${p.mint}`)
console.log(`Config:  ${p.config}`)

if (buy > 0) {
  const b = await prepareBuy({ wallet, pool: p.pool, sol: buy })
  b.tx.sign([kp])
  const bsig = await sendAndConfirm(b.tx, b.blockhash, b.lastValidBlockHeight)
  console.log(`\nBought ~${b.expectedTokens.toFixed(0)} tokens for ${buy} SOL`)
  console.log(`Buy tx:  ${explorerTx(bsig)}`)
}

await new Promise((r) => setTimeout(r, 2000))
const data = await fetchLaunch(p.pool)
const g = gradeLaunch(data)
console.log(`\nLaunchGuard grade: ${g.letter} (${g.score}/100)`)
console.log(g.verdict)
for (const c of g.cards) console.log(`  ${c.emoji} ${c.title}: ${c.letter} (${c.score}) – ${c.headline}`)
if (siteArg) console.log(`\nReport: ${site}/grade/${p.pool}`)
else console.log(`\nFull report: npx tsx scripts/grade.ts ${p.pool}`)
