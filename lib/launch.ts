import {
  ActivationType,
  BaseFeeMode,
  CollectFeeMode,
  DynamicBondingCurveClient,
  MigrationFeeOption,
  MigrationOption,
  TokenAuthorityOption,
  TokenDecimal,
  TokenType,
  buildCurve,
  deriveDbcPoolAddress,
} from '@meteora-ag/dynamic-bonding-curve-sdk'
import { address, createNoopSigner, createSolanaRpc } from '@solana/kit'
import { Keypair, type VersionedTransaction } from '@solana/web3.js'
import { RPC_URL, WSOL_MINT } from './constants'
import { toVersionedTransaction } from './tx'

/**
 * LaunchGuard's fair-launch defaults, in plain words:
 * - 1,000,000,000 tokens, all of them sold on the curve or put into the graduated pool. No team allocation.
 * - Anti-sniper fee: starts at 50% and slides down to 1% over the first 2 minutes, so bots that
 *   buy in the first seconds pay a lot, and everyone after pays a normal 1%.
 * - Dynamic fee on: fees rise a little when the price swings hard.
 * - Graduates to a Meteora DAMM v2 pool once 10 SOL (devnet) has been raised.
 * - 100% of the graduated pool's liquidity is locked forever (half creator, half partner).
 * - Token metadata is immutable after launch (nobody can change name/symbol/image).
 */
export const FAIR_DEFAULTS = {
  totalSupply: 1_000_000_000,
  decimals: 6,
  percentageSupplyOnMigration: 20,
  migrationQuoteThresholdSol: 10,
  startingFeeBps: 5000,
  endingFeeBps: 100,
  feePeriods: 60,
  feeDurationSeconds: 120,
  creatorTradingFeePercentage: 50,
  partnerPermanentLockedLiquidityPercentage: 50,
  creatorPermanentLockedLiquidityPercentage: 50,
}

export type LaunchInput = {
  wallet: string // the connected wallet (pays, is creator, partner and fee claimer)
  name: string
  symbol: string
  uri: string
  migrationQuoteThresholdSol?: number
  rpcUrl?: string
}

export type PreparedLaunch = {
  tx: VersionedTransaction
  configKeypair: Keypair
  mintKeypair: Keypair
  pool: string
  mint: string
  config: string
  blockhash: string
  lastValidBlockHeight: bigint
}

export function fairCurveConfig(thresholdSol = FAIR_DEFAULTS.migrationQuoteThresholdSol) {
  const d = FAIR_DEFAULTS
  return buildCurve({
    token: {
      tokenType: TokenType.SPLToken,
      tokenBaseDecimal: TokenDecimal.SIX,
      tokenQuoteDecimal: TokenDecimal.NINE,
      tokenAuthorityOption: TokenAuthorityOption.Immutable,
      totalTokenSupply: d.totalSupply,
      leftover: 0,
    },
    fee: {
      baseFeeParams: {
        baseFeeMode: BaseFeeMode.FeeSchedulerExponential,
        feeSchedulerParam: {
          startingFeeBps: d.startingFeeBps,
          endingFeeBps: d.endingFeeBps,
          numberOfPeriod: d.feePeriods,
          totalDuration: d.feeDurationSeconds,
        },
      },
      dynamicFeeEnabled: true,
      collectFeeMode: CollectFeeMode.QuoteToken,
      creatorTradingFeePercentage: d.creatorTradingFeePercentage,
      poolCreationFee: 0,
      enableFirstSwapWithMinFee: false,
    },
    migration: {
      migrationOption: MigrationOption.MET_DAMM_V2,
      migrationFeeOption: MigrationFeeOption.FixedBps100,
      migrationFee: { feePercentage: 0, creatorFeePercentage: 0 },
    },
    liquidityDistribution: {
      partnerLiquidityPercentage: 0,
      partnerPermanentLockedLiquidityPercentage: d.partnerPermanentLockedLiquidityPercentage,
      creatorLiquidityPercentage: 0,
      creatorPermanentLockedLiquidityPercentage: d.creatorPermanentLockedLiquidityPercentage,
    },
    lockedVesting: {
      totalLockedVestingAmount: 0,
      numberOfVestingPeriod: 0,
      cliffUnlockAmount: 0,
      totalVestingDuration: 0,
      cliffDurationFromMigrationTime: 0,
    },
    activationType: ActivationType.Timestamp,
    percentageSupplyOnMigration: d.percentageSupplyOnMigration,
    migrationQuoteThreshold: thresholdSol,
  })
}

/**
 * Build ONE transaction that creates the DBC config and the pool + token.
 * The wallet signs once; the two fresh keys (config, mint) are generated here and
 * must sign too (call prepared.tx.sign([configKeypair, mintKeypair]) after the wallet signs).
 */
export async function prepareLaunch(input: LaunchInput): Promise<PreparedLaunch> {
  const rpc = createSolanaRpc(input.rpcUrl || RPC_URL)
  const client = new DynamicBondingCurveClient(rpc)
  const configKeypair = Keypair.generate()
  const mintKeypair = Keypair.generate()
  const wallet = createNoopSigner(address(input.wallet))
  const cfg = fairCurveConfig(input.migrationQuoteThresholdSol)
  const { instructions } = await client.partner.createConfigAndPool({
    payer: wallet,
    config: createNoopSigner(address(configKeypair.publicKey.toBase58())),
    feeClaimer: wallet.address,
    leftoverReceiver: wallet.address,
    quoteMint: address(WSOL_MINT),
    ...cfg,
    preCreatePoolParam: {
      baseMint: createNoopSigner(address(mintKeypair.publicKey.toBase58())),
      name: input.name.slice(0, 32),
      symbol: input.symbol.slice(0, 10),
      uri: input.uri.slice(0, 200),
      poolCreator: wallet,
    },
  } as any)
  const { tx, blockhash, lastValidBlockHeight } = await toVersionedTransaction(rpc, instructions, input.wallet)
  const pool = await deriveDbcPoolAddress(
    address(WSOL_MINT),
    address(mintKeypair.publicKey.toBase58()),
    address(configKeypair.publicKey.toBase58()),
  )
  return {
    tx,
    configKeypair,
    mintKeypair,
    pool: String(pool),
    mint: mintKeypair.publicKey.toBase58(),
    config: configKeypair.publicKey.toBase58(),
    blockhash,
    lastValidBlockHeight,
  }
}
