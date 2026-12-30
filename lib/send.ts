import { Connection, type VersionedTransaction } from '@solana/web3.js'
import { RPC_URL } from './constants'

/** Send a fully signed transaction and wait for 'confirmed'. Returns the signature. */
export async function sendAndConfirm(
  tx: VersionedTransaction,
  blockhash: string,
  lastValidBlockHeight: bigint,
  rpcUrl = RPC_URL,
) {
  const conn = new Connection(rpcUrl, 'confirmed')
  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false, maxRetries: 5 })
  const res = await conn.confirmTransaction(
    { signature: sig, blockhash, lastValidBlockHeight: Number(lastValidBlockHeight) },
    'confirmed',
  )
  if (res.value.err) throw new Error(`Transaction failed: ${JSON.stringify(res.value.err)}`)
  return sig
}
