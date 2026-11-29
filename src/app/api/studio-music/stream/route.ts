import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const SAFE_MP3_NAME = /^[A-Za-z0-9 _\-.'(),!&+]+\.mp3$/i

export async function GET(req: NextRequest) {
  const filename = (req.nextUrl.searchParams.get('f') || '').trim()

  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\') || !SAFE_MP3_NAME.test(filename)) {
    return NextResponse.json({ error: 'Invalid audio file' }, { status: 400 })
  }

  const upstreamUrl = `https://incompetech.com/music/royalty-free/mp3-royaltyfree/${encodeURIComponent(filename)}`
  const headers: Record<string, string> = {}
  const range = req.headers.get('range')
  if (range) headers['range'] = range

  try {
    const upstream = await fetch(upstreamUrl, { headers })
    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json({ error: 'Track not found' }, { status: upstream.status })
    }

    const resHeaders = new Headers()
    resHeaders.set('Content-Type', 'audio/mpeg')
    resHeaders.set('Accept-Ranges', 'bytes')
    resHeaders.set('Cache-Control', 'public, max-age=86400, s-maxage=86400')

    const contentLength = upstream.headers.get('content-length')
    if (contentLength) resHeaders.set('Content-Length', contentLength)

    const contentRange = upstream.headers.get('content-range')
    if (contentRange) resHeaders.set('Content-Range', contentRange)

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    })
  } catch (err) {
    console.error('[studio-music/stream] Failed to proxy track:', err)
    return NextResponse.json({ error: 'Audio stream unavailable' }, { status: 502 })
  }
}
