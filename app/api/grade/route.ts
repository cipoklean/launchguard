import { NextRequest, NextResponse } from 'next/server'
import { fetchLaunch, LaunchNotFound } from '@/lib/fetch'
import { gradeLaunch } from '@/lib/grade'

export const dynamic = 'force-dynamic'

// GET /api/grade?address=<pool or mint>  ->  { data, report }
export async function GET(req: NextRequest) {
  const addr = req.nextUrl.searchParams.get('address') || ''
  try {
    const data = await fetchLaunch(addr)
    return NextResponse.json({ data, report: gradeLaunch(data) }, { headers: { 'Access-Control-Allow-Origin': '*' } })
  } catch (e: any) {
    const status = e instanceof LaunchNotFound ? 404 : 502
    return NextResponse.json({ error: e?.message || String(e) }, { status })
  }
}
