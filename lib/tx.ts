import {
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createTransactionMessage,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Instruction,
  type Rpc,
  type SolanaRpcApi,
} from '@solana/kit'
import { VersionedMessage, VersionedTransaction } from '@solana/web3.js'

/**
 * Turn Kit instructions (what the Meteora DBC SDK returns) into an unsigned
 * web3.js VersionedTransaction. Wallet adapters (Phantom, Solflare) and the CLI
 * both sign this same object, so the web launch and the CLI share one code path.
 */
export async function toVersionedTransaction(
  rpc: Rpc<SolanaRpcApi>,
  instructions: Instruction[],
  feePayer: string,
): Promise<{ tx: VersionedTransaction; lastValidBlockHeight: bigint; blockhash: string }> {
  const { value: latestBlockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(address(feePayer), m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  const compiled = compileTransaction(message)
  const vm = VersionedMessage.deserialize(new Uint8Array(compiled.messageBytes))
  return {
    tx: new VersionedTransaction(vm),
    lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
    blockhash: latestBlockhash.blockhash,
  }
}

export function txSize(tx: VersionedTransaction) {
  return tx.serialize().length
}
