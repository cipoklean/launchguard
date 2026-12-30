/**
 * Exercises the exact code path the web Launch page uses, without a browser wallet:
 * prepareLaunch() -> wallet.signTransaction() (a Keypair stands in for Phantom) ->
 * sign with the fresh config + mint keys -> simulate on devnet (nothing is sent).
 * Also builds a "buy a little" swap the same way and checks both transactions.
 *
 *   npx tsx scripts/test-launch-path.ts --keypair ./devnet-keypair.json [--pool <existing pool for the buy check>]
 */
import { readFileSync } from 'node:fs'
import { Connection, Keypair, type VersionedTransaction } from '@solana/web3.js'
import { prepareLaunch } from '../lib/launch'
import { prepareBuy } from '../lib/buy'
import { RPC_URL } from '../lib/constants'

const i = process.argv.indexOf('--keypair')
const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(i > -1 ? process.argv[i + 1] : './devnet-keypair.json', 'utf8'))))
const pi = process.argv.indexOf('--pool')
const conn = new Connection(RPC_URL, 'confirmed')

// what @solana/wallet-adapter-react's signTransaction does for a VersionedTransaction
const fakeWallet = {
  publicKey: kp.publicKey,
  async signTransaction<T extends VersionedTransaction>(tx: T): Promise<T> {
    tx.sign([kp])
    return tx
  },
}

let failures = 0
function check(name: string, ok: boolean, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
  if (!ok) failures++
}

const p = await prepareLaunch({ wallet: fakeWallet.publicKey.toBase58(), name: 'Path Test', symbol: 'PATH', uri: 'https://example.com/meta.json' })
const signed = await fakeWallet.signTransaction(p.tx)
signed.sign([p.configKeypair, p.mintKeypair])
const size = signed.serialize().length
check('launch tx fits in one Solana transaction', size <= 1232, `${size} bytes`)
const signers = signed.message.staticAccountKeys.slice(0, signed.message.header.numRequiredSignatures).map((k) => k.toBase58())
check('exactly 3 signers: wallet + config + mint', signers.length === 3 && signers[0] === kp.publicKey.toBase58(), signers.join(', '))
check('all signatures present', signed.signatures.every((s) => s.some((b) => b !== 0)))
const sim = await conn.simulateTransaction(signed, { sigVerify: true })
check('launch simulates OK on devnet', !sim.value.err, sim.value.err ? JSON.stringify(sim.value.err) : `${sim.value.unitsConsumed} CU`)
if (sim.value.err) console.log(sim.value.logs?.slice(-10).join('\n'))

if (pi > -1) {
  const b = await prepareBuy({ wallet: kp.publicKey.toBase58(), pool: process.argv[pi + 1], sol: 0.01 })
  const bs = await fakeWallet.signTransaction(b.tx)
  const bsim = await conn.simulateTransaction(bs, { sigVerify: true })
  check('buy simulates OK on devnet', !bsim.value.err, bsim.value.err ? JSON.stringify(bsim.value.err) : `~${b.expectedTokens.toFixed(0)} tokens for 0.01 SOL`)
  if (bsim.value.err) console.log(bsim.value.logs?.slice(-10).join('\n'))
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)
