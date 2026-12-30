import type { Metadata } from 'next'
import Report from '@/components/Report'
import { fetchLaunch, type LaunchData } from '@/lib/fetch'
import { gradeLaunch } from '@/lib/grade'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ address: string }>; searchParams: Promise<{ tx?: string }> }

async function tryFetch(address: string): Promise<LaunchData | null> {
  try {
    return await Promise.race([
      fetchLaunch(address),
      new Promise<null>((r) => setTimeout(() => r(null), 8000)),
    ])
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params
  return { title: `LaunchGuard grade · ${address.slice(0, 4)}…${address.slice(-4)}` }
}

export default async function GradePage({ params, searchParams }: Props) {
  const { address } = await params
  const { tx } = await searchParams
  // Read on the server first (fast first paint + works without JS); the browser refreshes after.
  const initial = tx ? null : await tryFetch(address)
  const g = initial ? gradeLaunch(initial) : null
  return (
    <div>
      {g && (
        <noscript>
          <p>
            Grade {g.letter} ({g.score}/100): {g.verdict}
          </p>
        </noscript>
      )}
      <div hidden data-grade={g?.letter ?? ''} data-score={g?.score ?? ''} id="lg-ssr-grade">
        {g ? `LaunchGuard grade ${g.letter} ${g.score}/100` : ''}
      </div>
      <Report address={address} initial={initial} justLaunchedTx={tx} />
    </div>
  )
}
