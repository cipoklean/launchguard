import { NextRequest, NextResponse } from 'next/server'

// Tiny Metaplex-style metadata JSON so launches made from LaunchGuard have a name + image
// without needing IPFS. /api/meta?n=Name&s=SYMBOL&i=https://image.png
export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const name = (q.get('n') || 'LaunchGuard token').slice(0, 32)
  const symbol = (q.get('s') || 'LG').slice(0, 10)
  const img = q.get('i') || ''
  const image = /^https?:\/\//.test(img) ? img : `${req.nextUrl.origin}/token.png`
  return NextResponse.json(
    {
      name,
      symbol,
      description: `${name} was launched on Solana devnet with LaunchGuard fair-launch defaults (Meteora Dynamic Bonding Curve).`,
      image,
      external_url: req.nextUrl.origin,
      properties: { files: [{ uri: image, type: 'image/png' }], category: 'image' },
    },
    { headers: { 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*' } },
  )
}
