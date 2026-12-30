import {
  DynamicBondingCurveClient,
  calculateFeeSchedulerEndingBaseFeeBps,
  getCurrentPoint,
  getPriceFromSqrtPrice,
} from '@meteora-ag/dynamic-bonding-curve-sdk'
import {
  address,
  createSolanaRpc,
  getAddressEncoder,
  getProgramDerivedAddress,
  isAddress,
} from '@solana/kit'
import { RPC_URL, WSOL_MINT } from './constants'

const METAPLEX = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s'
const FIXED_MIGRATED_FEE_BPS = [25, 30, 100, 200, 400, 600]

/** Everything the grader needs, as plain JSON-safe numbers and strings. */
export type LaunchData = {
  pool: string
  config: string
  mint: string
  creator: string
  feeClaimer: string
  name: string | null
  symbol: string | null
  uri: string | null
  quoteMint: string
  quoteIsSol: boolean
  quoteDecimals: number
  tokenDecimals: number
  // (1) curve position
  quoteReserve: number // in quote units (SOL)
  baseReserve: number // tokens still in the curve
  progress: number // 0..1 toward graduation
  priceNow: number // quote per token
  priceStart: number
  priceAtGraduation: number
  isMigrated: boolean
  supply: {
    total: number
    onCurve: number
    intoGraduatedPool: number
    teamVesting: number
    leftover: number
    fixedSupply: boolean
  }
  // (2) graduation
  thresholdQuote: number
  migrationTarget: 'DAMM v1' | 'DAMM v2' | 'unknown'
  migrationFeePercent: number
  creatorShareOfMigrationFeePercent: number
  graduatedPoolFeeBps: number | null
  // (3) fees
  fee: {
    mode: 'linear' | 'exponential' | 'rate-limiter' | 'unknown'
    startBps: number
    endBps: number
    nowBps: number
    durationSeconds: number
    secondsRemaining: number
    dynamicFee: boolean
    creatorSharePercent: number // of the trading fee after protocol cut
    protocolSharePercent: number
    poolCreationFeeSol: number
    rateLimiterIncrementBps?: number
  }
  // (4) liquidity locks after graduation
  liquidity: {
    partnerLocked: number
    creatorLocked: number
    partnerUnlocked: number
    creatorUnlocked: number
    partnerVesting: number
    creatorVesting: number
    vestingNote: string | null
  }
  tokenAuthority: number // see TokenAuthorityOption
  teamVesting: {
    totalTokens: number
    cliffSecondsAfterGraduation: number
    periods: number
    frequencySeconds: number
  }
  activationPoint: number
  currentPoint: number
  activationType: 'slot' | 'timestamp'
  fetchedAt: string
}

export class LaunchNotFound extends Error {}

function num(x: bigint | number, decimals = 0) {
  return Number(x) / 10 ** decimals
}

async function readMetadata(rpc: ReturnType<typeof createSolanaRpc>, mint: string) {
  try {
    const enc = getAddressEncoder()
    const [pda] = await getProgramDerivedAddress({
      programAddress: address(METAPLEX),
      seeds: [new TextEncoder().encode('metadata'), enc.encode(address(METAPLEX)), enc.encode(address(mint))],
    })
    const res = await rpc.getAccountInfo(pda, { encoding: 'base64' }).send()
    if (!res.value) return { name: null, symbol: null, uri: null }
    const bytes = Uint8Array.from(atob(res.value.data[0] as string), (c) => c.charCodeAt(0))
    const dv = new DataView(bytes.buffer)
    let o = 1 + 32 + 32
    const str = () => {
      const len = dv.getUint32(o, true)
      o += 4
      const s = new TextDecoder().decode(bytes.slice(o, o + len)).replace(/\0/g, '').trim()
      o += len
      return s
    }
    return { name: str() || null, symbol: str() || null, uri: str() || null }
  } catch {
    return { name: null, symbol: null, uri: null }
  }
}

/** Accepts a DBC pool address or a token mint; returns the decoded launch. */
export async function fetchLaunch(input: string, rpcUrl = RPC_URL): Promise<LaunchData> {
  const addr = input.trim()
  if (!isAddress(addr)) throw new LaunchNotFound('That does not look like a Solana address.')
  const rpc = createSolanaRpc(rpcUrl)
  const client = new DynamicBondingCurveClient(rpc)

  let poolAddress: string = addr
  let pool: any = null
  try {
    pool = await client.state.getPool(address(addr))
  } catch {
    pool = null
  }
  if (!pool || !pool.poolState) {
    const byMint = await client.state.getPoolByBaseMint(address(addr)).catch(() => null)
    if (!byMint) throw new LaunchNotFound('No Meteora bonding-curve launch found for that address on devnet.')
    poolAddress = String((byMint as any).publicKey ?? (byMint as any).address)
    pool = (byMint as any).account
  }
  const ps = pool.poolState ?? pool
  const cfg: any = await client.state.getPoolConfig(ps.config)
  if (!cfg) throw new LaunchNotFound('Found the pool but not its config account.')

  const quoteIsSol = String(cfg.quoteMint) === WSOL_MINT
  let quoteDecimals = 9
  if (!quoteIsSol) {
    const mi: any = await rpc.getAccountInfo(cfg.quoteMint, { encoding: 'jsonParsed' }).send()
    quoteDecimals = mi?.value?.data?.parsed?.info?.decimals ?? 9
  }
  const td = cfg.tokenDecimal as number
  const isTimestamp = cfg.activationType === 1
  const currentPoint = Number(await getCurrentPoint(rpc as any, cfg.activationType))
  const meta = await readMetadata(rpc, String(ps.baseMint))

  // ---- supply
  const onCurve = num(cfg.swapBaseAmount, td)
  const intoGraduatedPool = num(cfg.migrationBaseThreshold, td)
  const lv = cfg.lockedVestingConfig
  const teamVestingRaw = BigInt(lv.amountPerPeriod) * BigInt(lv.numberOfPeriod) + BigInt(lv.cliffUnlockAmount)
  const teamVesting = num(teamVestingRaw, td)
  const fixedSupply = cfg.fixedTokenSupplyFlag === 1
  const totalFixed = fixedSupply ? num(cfg.preMigrationTokenSupply, td) : 0
  const sumParts = onCurve + intoGraduatedPool + teamVesting
  const total = fixedSupply ? Math.max(totalFixed, sumParts) : sumParts
  const leftover = Math.max(0, total - sumParts)

  // ---- fees
  const bf = cfg.poolFees.baseFee
  const cliff = Number(bf.cliffFeeNumerator)
  const startBps = cliff / 1e5
  let mode: LaunchData['fee']['mode'] = 'unknown'
  let endBps = startBps
  let nowBps = startBps
  let durationPoints = 0
  let rateLimiterIncrementBps: number | undefined
  const elapsed = Math.max(0, currentPoint - Number(ps.activationPoint))
  if (bf.baseFeeMode === 0 || bf.baseFeeMode === 1) {
    mode = bf.baseFeeMode === 0 ? 'linear' : 'exponential'
    const periods = Number(bf.firstFactor)
    const freq = Number(bf.secondFactor)
    const reduction = Number(bf.thirdFactor)
    durationPoints = periods * freq
    endBps = periods > 0 ? calculateFeeSchedulerEndingBaseFeeBps(cliff, periods, freq, reduction, bf.baseFeeMode) : startBps
    const passed = freq > 0 ? Math.min(periods, Math.floor(elapsed / freq)) : periods
    const nowNum =
      bf.baseFeeMode === 0 ? cliff - passed * reduction : cliff * Math.pow(1 - reduction / 10000, passed)
    nowBps = Math.max(endBps, nowNum / 1e5)
  } else if (bf.baseFeeMode === 2) {
    mode = 'rate-limiter'
    rateLimiterIncrementBps = Number(bf.firstFactor)
    durationPoints = Number(bf.secondFactor)
    endBps = startBps
    nowBps = startBps
  }
  const pointSeconds = isTimestamp ? 1 : 0.4
  const durationSeconds = durationPoints * pointSeconds
  const secondsRemaining = Math.max(0, (durationPoints - elapsed) * pointSeconds)

  // ---- liquidity after graduation
  const pv = cfg.partnerLiquidityVestingInfo
  const cv = cfg.creatorLiquidityVestingInfo
  const partnerVesting = pv?.isInitialized ? pv.vestingPercentage : 0
  const creatorVesting = cv?.isInitialized ? cv.vestingPercentage : 0
  let vestingNote: string | null = null
  if (partnerVesting || creatorVesting) {
    const v = partnerVesting ? pv : cv
    const days = (v.cliffDurationFromMigrationTime + v.numberOfPeriods * v.frequency) / 86400
    vestingNote = `unlocks gradually over about ${days >= 1 ? Math.round(days) + ' days' : Math.round(days * 24) + ' hours'} after graduation`
  }

  const migratedFeeBps =
    cfg.migrationOption === 1
      ? cfg.migrationFeeOption === 6
        ? cfg.migratedPoolFeeBps
        : FIXED_MIGRATED_FEE_BPS[cfg.migrationFeeOption] ?? null
      : FIXED_MIGRATED_FEE_BPS[cfg.migrationFeeOption] ?? null

  const thresholdQuote = num(cfg.migrationQuoteThreshold, quoteDecimals)
  const quoteReserve = num(ps.quoteReserve, quoteDecimals)

  return {
    pool: poolAddress,
    config: String(ps.config),
    mint: String(ps.baseMint),
    creator: String(ps.creator),
    feeClaimer: String(cfg.feeClaimer),
    name: meta.name,
    symbol: meta.symbol,
    uri: meta.uri,
    quoteMint: String(cfg.quoteMint),
    quoteIsSol,
    quoteDecimals,
    tokenDecimals: td,
    quoteReserve,
    baseReserve: num(ps.baseReserve, td),
    progress: ps.isMigrated ? 1 : thresholdQuote > 0 ? Math.min(1, quoteReserve / thresholdQuote) : 0,
    priceNow: Number(getPriceFromSqrtPrice(ps.sqrtPrice, td, quoteDecimals).toString()),
    priceStart: Number(getPriceFromSqrtPrice(cfg.sqrtStartPrice, td, quoteDecimals).toString()),
    priceAtGraduation: Number(getPriceFromSqrtPrice(cfg.migrationSqrtPrice, td, quoteDecimals).toString()),
    isMigrated: ps.isMigrated === 1,
    supply: { total, onCurve, intoGraduatedPool, teamVesting, leftover, fixedSupply },
    thresholdQuote,
    migrationTarget: cfg.migrationOption === 1 ? 'DAMM v2' : cfg.migrationOption === 0 ? 'DAMM v1' : 'unknown',
    migrationFeePercent: cfg.migrationFeePercentage,
    creatorShareOfMigrationFeePercent: cfg.creatorMigrationFeePercentage,
    graduatedPoolFeeBps: migratedFeeBps,
    fee: {
      mode,
      startBps,
      endBps,
      nowBps,
      durationSeconds,
      secondsRemaining,
      dynamicFee: cfg.poolFees.dynamicFee?.initialized === 1,
      creatorSharePercent: cfg.creatorTradingFeePercentage,
      protocolSharePercent: 20,
      poolCreationFeeSol: num(cfg.poolCreationFee ?? 0n, 9),
      rateLimiterIncrementBps,
    },
    liquidity: {
      partnerLocked: cfg.partnerPermanentLockedLiquidityPercentage,
      creatorLocked: cfg.creatorPermanentLockedLiquidityPercentage,
      partnerUnlocked: cfg.partnerLiquidityPercentage,
      creatorUnlocked: cfg.creatorLiquidityPercentage,
      partnerVesting,
      creatorVesting,
      vestingNote,
    },
    tokenAuthority: cfg.tokenUpdateAuthority,
    teamVesting: {
      totalTokens: teamVesting,
      cliffSecondsAfterGraduation: Number(lv.cliffDurationFromMigrationTime),
      periods: Number(lv.numberOfPeriod),
      frequencySeconds: Number(lv.frequency),
    },
    activationPoint: Number(ps.activationPoint),
    currentPoint,
    activationType: isTimestamp ? 'timestamp' : 'slot',
    fetchedAt: new Date().toISOString(),
  }
}
