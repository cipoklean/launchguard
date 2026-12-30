export const CLUSTER = 'devnet' as const
export const RPC_URL =
  (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_RPC_URL) ||
  'https://api.devnet.solana.com'
export const WSOL_MINT = 'So11111111111111111111111111111111111111112'
export const DBC_PROGRAM_ID = 'dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN'
export const FAUCET_URL = 'https://faucet.solana.com'

/** The devnet pool of $GOF, launched with LaunchGuard from Phantom. Shown by "Try an example". */
export const EXAMPLE_POOL = process.env?.NEXT_PUBLIC_EXAMPLE_POOL || 'CXMesQsUe5mgrvEYihX2fNRHX2WBotC7zdo5hQQoZwMC'

export function explorerTx(sig: string) {
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`
}
export function explorerAddress(addr: string) {
  return `https://explorer.solana.com/address/${addr}?cluster=devnet`
}
