import type { LaunchData } from './fetch'

export type Letter = 'A' | 'B' | 'C' | 'D' | 'F'

export type MechanismCard = {
  key: 'curve' | 'graduation' | 'fees' | 'locks'
  title: string
  emoji: string
  score: number // 0..100
  letter: Letter
  headline: string // one plain sentence
  points: string[] // short everyday-language bullets
  numbers: { label: string; value: string }[]
}

export type GradeReport = {
  letter: Letter
  score: number
  verdict: string
  suits: string[]
  watchOut: string[]
  cards: MechanismCard[]
  tokenLabel: string
}

export const WEIGHTS = { curve: 0.2, graduation: 0.2, fees: 0.25, locks: 0.35 }

export function letterFor(score: number): Letter {
  if (score >= 85) return 'A'
  if (score >= 70) return 'B'
  if (score >= 55) return 'C'
  if (score >= 40) return 'D'
  return 'F'
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)))
const pct = (n: number, d = 0) => `${(n * 100).toFixed(d)}%`
const bps = (b: number) => {
  const p = b / 100
  return `${p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1).replace(/\.0$/, '') : p.toFixed(2).replace(/0$/, '')}%`
}
const fmt = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(2).replace(/\.00$/, '')}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K` : n.toLocaleString('en-US', { maximumFractionDigits: 4 })
const duration = (s: number) =>
  s <= 0 ? '0 seconds' : s < 120 ? `${Math.round(s)} seconds` : s < 7200 ? `${Math.round(s / 60)} minutes` : s < 172800 ? `${Math.round(s / 3600)} hours` : `${Math.round(s / 86400)} days`

function quote(d: LaunchData, amount: number) {
  const unit = d.quoteIsSol ? 'SOL' : 'quote tokens'
  return `${amount.toLocaleString('en-US', { maximumFractionDigits: amount < 1 ? 4 : 2 })} ${unit}`
}

// (1) Where it is on the price curve + who got tokens
function curveCard(d: LaunchData): MechanismCard {
  const s = d.supply
  const publicShare = s.total > 0 ? (s.onCurve + s.intoGraduatedPool) / s.total : 1
  const teamShare = s.total > 0 ? s.teamVesting / s.total : 0
  const leftoverShare = s.total > 0 ? s.leftover / s.total : 0
  let score = 100
  if (teamShare > 0.05) score -= Math.min(50, (teamShare - 0.05) * 200)
  if (leftoverShare > 0.1) score -= Math.min(25, (leftoverShare - 0.1) * 100)
  const priceMultiple = d.priceStart > 0 ? d.priceNow / d.priceStart : 1
  const toGrad = d.priceNow > 0 ? d.priceAtGraduation / d.priceNow : 1
  const points: string[] = []
  points.push(
    `Think of it as an escalator: the price starts low and every buy pushes it up a step. ${
      d.isMigrated
        ? 'This one has already reached the top and graduated.'
        : `It is ${pct(d.progress, d.progress < 0.01 ? 1 : 0)} of the way to the top.`
    }`,
  )
  if (!d.isMigrated)
    points.push(
      priceMultiple < 1.05
        ? 'Almost nobody has bought yet, so you would be near the very first price.'
        : `The price is already ${priceMultiple.toFixed(priceMultiple < 10 ? 1 : 0)}× where it started. If it graduates, the price at the top is about ${toGrad.toFixed(1)}× today’s.`,
    )
  points.push(
    teamShare <= 0.0001
      ? `No hidden team stash: ${pct(publicShare)} of all tokens are sold on the curve or go into the public pool.`
      : `${pct(teamShare)} of tokens are set aside for the team (released slowly after graduation). The public gets ${pct(publicShare)}.`,
  )
  const headline =
    score >= 85
      ? 'Fair start: everyone buys from the same price ladder, no insider pile.'
      : score >= 60
        ? 'Mostly fair, but a slice of the supply is held back for insiders.'
        : 'A big part of the supply sits with insiders. Be careful.'
  return {
    key: 'curve',
    title: 'Price curve & who gets the tokens',
    emoji: '📈',
    score: clamp(score),
    letter: letterFor(clamp(score)),
    headline,
    points,
    numbers: [
      { label: 'Progress to graduation', value: pct(d.progress, 1) },
      { label: 'Raised so far', value: quote(d, d.quoteReserve) },
      { label: 'Price now vs start', value: `${priceMultiple.toFixed(2)}×` },
      { label: 'Public share of supply', value: pct(publicShare) },
      { label: 'Total supply', value: fmt(s.total) },
    ],
  }
}

// (2) Graduation threshold and where liquidity goes
function graduationCard(d: LaunchData): MechanismCard {
  let score = 90
  const points: string[] = []
  const t = d.thresholdQuote
  if (d.quoteIsSol) {
    if (t < 1) score = 50
    else if (t < 5) score = 75
    else score = 92
  }
  if (d.migrationFeePercent > 0) score -= Math.min(40, d.migrationFeePercent * 3)
  if (d.migrationTarget === 'unknown') score -= 20
  points.push(
    `Graduation is the finish line: once buyers have put in ${quote(d, t)}, the token leaves the launch curve and moves to a normal Meteora trading pool (${d.migrationTarget}).`,
  )
  if (d.quoteIsSol && t < 1)
    points.push('That finish line is very low. One or two buys could trigger it, so “graduated” says little here.')
  else if (!d.isMigrated)
    points.push(`${quote(d, Math.max(0, t - d.quoteReserve))} more needs to come in before that happens.`)
  points.push(
    d.migrationFeePercent > 0
      ? `At graduation ${d.migrationFeePercent}% of the money raised is taken as a fee${d.creatorShareOfMigrationFeePercent ? ` (${d.creatorShareOfMigrationFeePercent}% of that goes to the creator)` : ''}. That money does not go into the pool.`
      : 'No extra fee is skimmed off the money raised when it graduates. It all goes into the new pool.',
  )
  if (d.graduatedPoolFeeBps != null)
    points.push(`After graduation, each trade in the new pool pays about ${bps(d.graduatedPoolFeeBps)}.`)
  const headline = d.isMigrated
    ? `Already graduated to Meteora ${d.migrationTarget}.`
    : score >= 85
      ? 'Clear finish line, and the raised money goes straight into a real pool.'
      : score >= 60
        ? 'Graduation works, but check the finish line and the fee taken.'
        : 'The graduation rules are weak or take a big cut.'
  return {
    key: 'graduation',
    title: 'Graduation (the finish line)',
    emoji: '🎓',
    score: clamp(score),
    letter: letterFor(clamp(score)),
    headline,
    points,
    numbers: [
      { label: 'Finish line', value: quote(d, t) },
      { label: 'Moves to', value: `Meteora ${d.migrationTarget}` },
      { label: 'Cut taken at graduation', value: `${d.migrationFeePercent}%` },
      ...(d.graduatedPoolFeeBps != null ? [{ label: 'Trading fee after', value: bps(d.graduatedPoolFeeBps) }] : []),
    ],
  }
}

// (3) Fee schedule
function feesCard(d: LaunchData): MechanismCard {
  const f = d.fee
  let score = 70
  const points: string[] = []
  const antiSniper = (f.mode === 'linear' || f.mode === 'exponential') && f.startBps > f.endBps + 1 && f.durationSeconds > 0
  if (antiSniper) score += 15
  if (f.mode === 'rate-limiter') score += 10
  if (f.endBps <= 100) score += 15
  else if (f.endBps <= 200) score += 5
  else if (f.endBps <= 500) score -= 15
  else score -= 40
  if (f.dynamicFee) score += 3
  if (d.graduatedPoolFeeBps != null && d.graduatedPoolFeeBps >= 400) score -= 10
  if (antiSniper) {
    points.push(
      `Anti-bot toll: the first buyers pay ${bps(f.startBps)}, and it slides down to ${bps(f.endBps)} over ${duration(f.durationSeconds)}. Like surge pricing that punishes bots rushing in at second one.`,
    )
    points.push(
      f.secondsRemaining > 0
        ? `Right now the fee is about ${bps(f.nowBps)}. Wait about ${duration(f.secondsRemaining)} and it drops to ${bps(f.endBps)}.`
        : `That window is over. Every trade now pays the normal ${bps(f.endBps)}.`,
    )
  } else if (f.mode === 'rate-limiter') {
    points.push(
      `Big-buy brake: the fee starts at ${bps(f.startBps)} and grows by ${bps(f.rateLimiterIncrementBps || 0)} for each extra chunk you buy at once, for the first ${duration(f.durationSeconds)}. Small buyers are fine, whales pay more.`,
    )
  } else {
    points.push(`Flat fee of ${bps(f.endBps)} on every trade. No special protection against bots at launch.`)
  }
  if (f.dynamicFee) points.push('When the price swings wildly, fees rise a little, which makes quick flips less attractive.')
  const creator = (100 - f.protocolSharePercent) * (f.creatorSharePercent / 100)
  const partner = 100 - f.protocolSharePercent - creator
  points.push(
    `Where your fee goes: about ${creator.toFixed(0)}% to the creator, ${partner.toFixed(0)}% to the launch platform, ${f.protocolSharePercent}% to Meteora.`,
  )
  const headline =
    score >= 85
      ? 'Low normal fee, with a toll that makes launch-second bots pay.'
      : score >= 65
        ? 'Fees are OK, but know what you pay.'
        : 'Fees are high. Every buy and sell costs you a lot.'
  return {
    key: 'fees',
    title: 'Fees & anti-sniper protection',
    emoji: '🛡️',
    score: clamp(score),
    letter: letterFor(clamp(score)),
    headline,
    points,
    numbers: [
      { label: 'Fee right now', value: bps(f.nowBps) },
      { label: 'Starting fee', value: bps(f.startBps) },
      { label: 'Normal fee', value: bps(f.endBps) },
      { label: 'Anti-bot window', value: f.durationSeconds ? duration(f.durationSeconds) : 'none' },
      { label: 'Creator / platform / Meteora', value: `${creator.toFixed(0)} / ${partner.toFixed(0)} / ${f.protocolSharePercent}` },
    ],
  }
}

// (4) Liquidity locks after graduation
function locksCard(d: LaunchData): MechanismCard {
  const l = d.liquidity
  const locked = l.partnerLocked + l.creatorLocked
  const vesting = l.partnerVesting + l.creatorVesting
  const unlocked = l.partnerUnlocked + l.creatorUnlocked
  const effective = locked + vesting * 0.6
  let score = effective >= 90 ? 100 : effective >= 50 ? 80 : effective >= 25 ? 60 : effective >= 10 ? 45 : 20
  const points: string[] = []
  points.push(
    `After graduation, the money in the pool is what lets you sell. Locked liquidity is like cash bolted into the shop’s till: nobody can grab it and run.`,
  )
  points.push(
    locked >= 99
      ? 'All of it is locked forever. The creator and platform can collect trading fees but can never pull the pool’s money out.'
      : `${locked}% is locked forever${vesting ? `, ${vesting}% ${l.vestingNote || 'unlocks slowly'}` : ''}${unlocked ? `, and ${unlocked}% can be withdrawn right after graduation` : ''}.`,
  )
  if (unlocked > 0)
    points.push(
      `The withdrawable ${unlocked}% (creator ${l.creatorUnlocked}%, platform ${l.partnerUnlocked}%) is the “rug” risk: if pulled, selling gets harder and the price drops.`,
    )
  const ta = d.tokenAuthority
  if (ta === 3 || ta === 4) {
    score -= 40
    points.push('Warning: someone can still print new tokens. That can dilute your share at any time.')
  } else if (ta === 1) {
    points.push('The token’s name and picture are frozen. Nobody can swap them later.')
  } else {
    score -= 5
    points.push(`The ${ta === 2 ? 'platform' : 'creator'} can still edit the token’s name and picture (not the supply).`)
  }
  const headline =
    score >= 85
      ? 'Liquidity is locked after graduation, so the money can’t be pulled out from under you.'
      : score >= 60
        ? 'Partly locked. Some liquidity can be pulled after graduation.'
        : 'Little or no lock. The pool’s money could be pulled after graduation.'
  return {
    key: 'locks',
    title: 'Liquidity lock after graduation',
    emoji: '🔒',
    score: clamp(score),
    letter: letterFor(clamp(score)),
    headline,
    points,
    numbers: [
      { label: 'Locked forever', value: `${locked}%` },
      { label: 'Unlocks slowly', value: `${vesting}%` },
      { label: 'Withdrawable at graduation', value: `${unlocked}%` },
      { label: 'Split (creator / platform)', value: `${l.creatorLocked + l.creatorUnlocked + l.creatorVesting} / ${l.partnerLocked + l.partnerUnlocked + l.partnerVesting}` },
    ],
  }
}

export function gradeLaunch(d: LaunchData): GradeReport {
  const cards = [curveCard(d), graduationCard(d), feesCard(d), locksCard(d)]
  const byKey = Object.fromEntries(cards.map((c) => [c.key, c])) as Record<MechanismCard['key'], MechanismCard>
  let score =
    byKey.curve.score * WEIGHTS.curve +
    byKey.graduation.score * WEIGHTS.graduation +
    byKey.fees.score * WEIGHTS.fees +
    byKey.locks.score * WEIGHTS.locks
  // One very weak area caps the grade: a great fee schedule cannot hide a rug-able pool.
  const worst = Math.min(...cards.map((c) => c.score))
  if (worst < 40) score = Math.min(score, 69)
  score = clamp(score)
  const letter = letterFor(score)
  const tokenLabel = d.symbol ? `$${d.symbol}` : d.name || 'This token'

  const verdicts: Record<Letter, string> = {
    A: `${tokenLabel} plays fair: bots pay extra at launch, no insider stash, and the money gets locked once it graduates.`,
    B: `${tokenLabel} is mostly fair. One or two things are worth a look before you buy.`,
    C: `${tokenLabel} has mixed rules. Only put in a small amount you can afford to lose.`,
    D: `${tokenLabel} has weak protections. Think twice.`,
    F: `${tokenLabel} has red flags. The rules favour insiders over buyers.`,
  }

  const suits: string[] = []
  const watchOut: string[] = []
  if (d.isMigrated) suits.push('People who want to trade an already-graduated token in a normal Meteora pool.')
  else if (d.progress < 0.1)
    suits.push('Early birds who accept that it may never reach the finish line. Use only money you can lose.')
  else if (d.progress < 0.8) suits.push('People who like joining once others have shown interest, but before the finish line.')
  else suits.push('Cautious buyers: it is close to graduating, so less upside but a real pool is near.')
  if (letter === 'A' || letter === 'B') suits.push('Small, curious first buys. Good for learning how launches work.')
  if (d.fee.secondsRemaining > 0)
    watchOut.push(`Launch toll still on: wait about ${duration(d.fee.secondsRemaining)} for the fee to drop to ${bps(d.fee.endBps)}.`)
  cards.filter((c) => c.score < 60).forEach((c) => watchOut.push(c.headline))
  if (!d.quoteIsSol) watchOut.push('This launch is priced in a token other than SOL. Check what that token is worth.')

  return { letter, score, verdict: verdicts[letter], suits, watchOut, cards, tokenLabel }
}
