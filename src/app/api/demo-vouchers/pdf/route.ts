import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import PDFDocument from 'pdfkit'
import QRCode from 'qrcode'
// @ts-ignore
import Helvetica from 'pdfkit/standard-fonts/Helvetica'
// @ts-ignore
import HelveticaBold from 'pdfkit/standard-fonts/HelveticaBold'
// @ts-ignore
import TimesBold from 'pdfkit/standard-fonts/TimesBold'
// @ts-ignore
import TimesRoman from 'pdfkit/standard-fonts/TimesRoman'

try {
  const register = (PDFDocument as any).registerStdFonts || (PDFDocument as any).default?.registerStdFonts
  if (typeof register === 'function') {
    register(Helvetica, HelveticaBold, TimesBold, TimesRoman)
  }
} catch {
  // Already registered
}

export const dynamic = 'force-dynamic'

function safePdf(str: any, fallback = ''): string {
  const raw = str ? String(str) : fallback
  return raw
    .replace(/£/g, 'GBP ')
    .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, '|')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7E\n]/g, '')
    .trim()
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const rawAmount = Number(searchParams.get('amount') || '50')
    const amount = Number.isFinite(rawAmount) && rawAmount >= 10 && rawAmount <= 1000 ? rawAmount : 50
    const recipient = safePdf(searchParams.get('to'), 'A Special Guest').slice(0, 60)
    const sender = safePdf(searchParams.get('from'), 'The Ship Inn Fan').slice(0, 60)
    const message = safePdf(
      searchParams.get('message'),
      'Wishing you a wonderful evening of roaring log fires, Exmoor ales & coastal dining at Porlock Weir!'
    ).slice(0, 220)
    const code = safePdf(searchParams.get('code'), 'SHIP-DEMO-7924').slice(0, 24)
    const theme = (searchParams.get('theme') || 'banknote').toLowerCase()
    const expires = safePdf(searchParams.get('expires'), 'Valid for 12 Months from Issue').slice(0, 40)

    const isChristmas = theme === 'christmas'
    const isBirthday = theme === 'birthday'

    const artFile = isChristmas
      ? 'ship-inn-voucher-christmas.jpg'
      : isBirthday
        ? 'ship-inn-voucher-birthday.jpg'
        : 'ship-inn-voucher-bg.jpg'

    const inkColor = isChristmas ? '#5b0f1b' : isBirthday ? '#0f3d4c' : '#1b2b44'
    const accentGold = '#b45309'
    const parchment = isChristmas ? '#faf4e8' : isBirthday ? '#f9f6ec' : '#FAF6E9'

    // Generate REAL scannable QR code PNG buffer linking directly to the Bar Redemption screen
    const redeemUrl = `https://www.theshipinnporlockweir.co.uk/demo-vouchers-7924?code=${encodeURIComponent(code)}`
    const qrBuf = await QRCode.toBuffer(redeemUrl, {
      type: 'png',
      width: 320,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    })

    const artPath = path.join(process.cwd(), 'public', 'icons', artFile)
    const artBuf = fs.existsSync(artPath) ? fs.readFileSync(artPath) : null

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      // Landscape A5 (595 x 420 pt)
      const doc = new PDFDocument({
        size: [595, 420],
        margin: 0,
        info: {
          Title: `The Ship Inn Gift Voucher - ${code}`,
          Author: 'The Ship Inn Porlock Weir'
        }
      })

      const chunks: Buffer[] = []
      doc.on('data', (chunk: Buffer) => chunks.push(chunk))
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)

      doc.rect(0, 0, 595, 420).fill('#ffffff')
      doc.rect(10, 10, 575, 400).fill(parchment)

      // Top Banknote Artwork (1600x893 => 575 x 321 pt)
      if (artBuf) {
        doc.image(artBuf, 10, 10, { width: 575, height: 321 })
      }

      // Stamp £ Value, Recipient & Code cleanly INSIDE each artwork's built-in ornate box
      const boxCenterY = isBirthday ? 216 : 232

      doc
        .font('Times-Bold')
        .fontSize(28)
        .fillColor(inkColor)
        .text(`\u00A3${amount.toFixed(2)}`, 168, boxCenterY - 15, { width: 106, align: 'center' })

      doc.moveTo(278, boxCenterY - 22).lineTo(278, boxCenterY + 26).lineWidth(0.9).strokeColor('#94a3b8').stroke()

      doc
        .font('Helvetica-Bold')
        .fontSize(7)
        .fillColor('#64748b')
        .text('PRESENTED TO:', 286, boxCenterY - 21, { width: 140 })
      doc
        .font('Times-Bold')
        .fontSize(13)
        .fillColor(inkColor)
        .text(recipient, 286, boxCenterY - 11, { width: 140, ellipsis: true })
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(accentGold)
        .text(code, 286, boxCenterY + 8, { width: 140 })
      doc
        .font('Helvetica')
        .fontSize(7)
        .fillColor('#475569')
        .text(expires, 286, boxCenterY + 20, { width: 140 })

      // Subtle DEMO stamp at top-right inside frame
      doc.roundedRect(472, 20, 96, 17, 4).fill('#fef3c7')
      doc
        .font('Helvetica-Bold')
        .fontSize(7)
        .fillColor('#92400e')
        .text('DEMO PREVIEW', 472, 25, { width: 96, align: 'center' })

      // Bottom Parchment Strip: Personal Message + T&Cs (Left) & Real QR Code (Right)
      doc.rect(10, 331, 575, 79).fill(parchment).lineWidth(1.5).strokeColor(inkColor).stroke()

      doc
        .font('Times-Roman')
        .fontSize(9.5)
        .fillColor('#1e293b')
        .text(`"${message}"  - From ${sender}`, 20, 338, { width: 465, height: 28, lineGap: 1.5 })

      doc
        .font('Helvetica-Bold')
        .fontSize(6.5)
        .fillColor(inkColor)
        .text('TERMS & CONDITIONS:', 20, 369)
      doc
        .font('Helvetica')
        .fontSize(6.2)
        .fillColor('#475569')
        .text(
          'Valid for 12 months from issue on food, drink & stays at The Ship Inn, Porlock Weir (TA24 8PB). Partial balances honoured; no cash change given. Non-refundable & non-exchangeable for cash. Advance booking advised (01643 863288); quote code when booking & present QR on arrival. DEMO SAMPLE ONLY.',
          20,
          378,
          { width: 465, lineGap: 1.5 }
        )

      // Right: REAL SCANNABLE QR CODE BOX
      doc.roundedRect(496, 335, 82, 71, 5).fill('#ffffff').lineWidth(0.8).strokeColor('#cbd5e1').stroke()
      doc.image(qrBuf, 509, 338, { width: 56, height: 56 })
      doc
        .font('Helvetica-Bold')
        .fontSize(6.2)
        .fillColor(inkColor)
        .text('SCAN AT BAR', 496, 396, { width: 82, align: 'center' })

      doc.end()
    })

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="The-Ship-Inn-Gift-Voucher-${code}.pdf"`,
        'Cache-Control': 'no-store'
      }
    })
  } catch (err: any) {
    console.error('Demo Voucher PDF error:', err)
    return NextResponse.json({ error: err?.message || 'Failed to generate voucher PDF' }, { status: 500 })
  }
}
