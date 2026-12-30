/** Grade any DBC pool or token mint on devnet:  npx tsx scripts/grade.ts <pool-or-mint> [--json] */
import { fetchLaunch } from '../lib/fetch'
import { gradeLaunch } from '../lib/grade'
const addr = process.argv[2]
if (!addr) { console.error('usage: npx tsx scripts/grade.ts <pool-or-mint>'); process.exit(1) }
const d = await fetchLaunch(addr)
const g = gradeLaunch(d)
if (process.argv.includes('--json')) { console.log(JSON.stringify({ data: d, report: g }, null, 2)); process.exit(0) }
console.log(`${d.name ?? '?'} ($${d.symbol ?? '?'})  pool ${d.pool}  mint ${d.mint}`)
console.log(`Grade ${g.letter} (${g.score}/100): ${g.verdict}`)
for (const c of g.cards) {
  console.log(`\n${c.emoji} ${c.title} — ${c.letter} (${c.score})\n  ${c.headline}`)
  c.points.forEach((p) => console.log(`   • ${p}`))
}
console.log(`\nSuits: ${g.suits.join(' | ')}`)
if (g.watchOut.length) console.log(`Watch out: ${g.watchOut.join(' | ')}`)
