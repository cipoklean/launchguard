import { DynamicBondingCurveClient, getCurrentPoint } from '@meteora-ag/dynamic-bonding-curve-sdk'
import { address, createNoopSigner, createSolanaRpc } from '@solana/kit'
import { RPC_URL } from './constants'
import { toVersionedTransaction } from './tx'

/** Build a small "buy" (SOL -> token) on a DBC pool. The wallet is the only signer. */
export async function prepareBuy(opts: { wallet: string; pool: string; sol: number; slippageBps?: number; rpcUrl?: string }) {
  const rpc = createSolanaRpc(opts.rpcUrl || RPC_URL)
  const client = new DynamicBondingCurveClient(rpc)
  const vp: any = await client.state.getPool(address(opts.pool))
  if (!vp) throw new Error('Pool not found')
  const cfg: any = await client.state.getPoolConfig(vp.poolState.config)
  if (!cfg) throw new Error('Config not found')
  if (vp.poolState.isMigrated === 1) throw new Error('This pool already graduated; buy it on Meteora DAMM instead.')
  const amountIn = BigInt(Math.round(opts.sol * 1e9))
  const currentPoint = await getCurrentPoint(rpc as any, cfg.activationType)
  const q: any = client.pool.swapQuote({
    virtualPool: vp,
    config: cfg,
    swapBaseForQuote: false,
    amountIn,
    slippageBps: opts.slippageBps ?? 500,
    currentPoint,
  } as any)
  const owner = createNoopSigner(address(opts.wallet))
  const { instructions } = await client.pool.swap({
    owner,
    amountIn,
    minimumAmountOut: q.minimumAmountOut,
    swapBaseForQuote: false,
    pool: address(opts.pool),
    referralTokenAccount: null,
  })
  const built = await toVersionedTransaction(rpc, instructions, opts.wallet)
  return { ...built, expectedTokens: Number(q.outputAmount) / 10 ** cfg.tokenDecimal, tradingFeeSol: Number(q.tradingFee) / 1e9 }
}
