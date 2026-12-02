import { NextResponse } from 'next/server'
import QRCode from 'qrcode'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const rawCode = (searchParams.get('code') || 'PROMO-XMAS-5GBP').trim().toUpperCase().slice(0, 32)
    const safeCode = rawCode.replace(/[^A-Z0-9\-_]/g, '') || 'PROMO-XMAS-5GBP'
    const redeemUrl = `https://www.theshipinnporlockweir.co.uk/demo-vouchers-7924?code=${encodeURIComponent(safeCode)}`

    const pngBuf = await QRCode.toBuffer(redeemUrl, {
      type: 'png',
      width: 240,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    })

    return new NextResponse(new Uint8Array(pngBuf), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400'
      }
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to generate QR' }, { status: 500 })
  }
}
