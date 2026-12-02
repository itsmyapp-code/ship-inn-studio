import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'
import PDFDocument from 'pdfkit'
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
    ).slice(0, 240)
    const code = safePdf(searchParams.get('code'), 'SHIP-DEMO-7924').slice(0, 24)
    const theme = (searchParams.get('theme') || 'harbour').toLowerCase()
    const expires = safePdf(searchParams.get('expires'), 'Valid for 12 Months from Issue').slice(0, 40)

    const isChristmas = theme === 'christmas'
    const isBirthday = theme === 'birthday'
    const primaryBg = isChristmas ? '#5b0f1b' : isBirthday ? '#113b47' : '#0a192f'
    const accentGold = '#d97706'
    const lightTint = isChristmas ? '#fff7f7' : isBirthday ? '#f0fdfa' : '#f8fafc'

    // Load Ship Inn crest PNG
    const logoPath = path.join(process.cwd(), 'public', 'icons', 'ship-inn-email-logo.png')
    const logoBuf = fs.existsSync(logoPath) ? fs.readFileSync(logoPath) : null

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      // Landscape A5 (595 x 420 pt) — prints crisply onto half an A4 sheet or fits nicely in a gift card envelope!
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

      // Outer white card + double gold/navy luxury border
      doc.rect(0, 0, 595, 420).fill('#ffffff')
      doc.rect(14, 14, 567, 392).lineWidth(3).strokeColor(primaryBg).stroke()
      doc.rect(20, 20, 555, 380).lineWidth(1.2).strokeColor(accentGold).stroke()

      // Left decorative header band
      doc.rect(20, 20, 190, 380).fill(primaryBg)
      doc.rect(210, 20, 3, 380).fill(accentGold)

      // Logo inside left band
      if (logoBuf) {
        doc.circle(115, 92, 42).fill('#ffffff')
        doc.image(logoBuf, 81, 58, { width: 68, height: 68 })
      }

      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor('#fcd34d')
        .text('EST. 15TH CENTURY', 28, 150, { width: 174, align: 'center' })

      doc
        .font('Times-Bold')
        .fontSize(20)
        .fillColor('#ffffff')
        .text('The Ship Inn', 28, 168, { width: 174, align: 'center' })

      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor('#cbd5e1')
        .text('PORLOCK WEIR HARBOUR\nEXMOOR NATIONAL PARK', 28, 196, { width: 174, align: 'center' })

      // Big £ value box on left panel
      doc.roundedRect(40, 242, 150, 62, 8).fill('#ffffff')
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#64748b')
        .text('VOUCHER VALUE', 40, 252, { width: 150, align: 'center' })
      doc
        .font('Times-Bold')
        .fontSize(28)
        .fillColor(primaryBg)
        .text(`\u00A3${amount.toFixed(2)}`, 40, 266, { width: 150, align: 'center' })

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#cbd5e1')
        .text('Redeemable on Dining,\nDrinks & Overnight Stays\nTel: 01643 863288', 28, 326, {
          width: 174,
          align: 'center',
          lineGap: 3
        })

      // Right content panel
      doc.rect(213, 20, 362, 380).fill(lightTint)

      const bannerLabel = isChristmas
        ? 'FESTIVE GIFT VOUCHER'
        : isBirthday
          ? 'CELEBRATION GIFT VOUCHER'
          : 'OFFICIAL GIFT VOUCHER'

      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(accentGold)
        .text(bannerLabel, 236, 42, { width: 316, align: 'left' })

      doc
        .font('Times-Bold')
        .fontSize(24)
        .fillColor(primaryBg)
        .text('A Gift by the Sea', 236, 58, { width: 316 })

      // Subtle DEMO watermark banner
      doc.roundedRect(442, 36, 114, 22, 4).fill('#fef3c7')
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor('#92400e')
        .text('DEMO PREVIEW', 442, 43, { width: 114, align: 'center' })

      // Recipient & Sender
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#64748b')
        .text('PRESENTED TO:', 236, 102)
      doc
        .font('Times-Bold')
        .fontSize(18)
        .fillColor('#0f172a')
        .text(recipient, 236, 115, { width: 316 })

      // Personal Message Box
      doc.roundedRect(236, 148, 316, 84, 8).fill('#ffffff').lineWidth(0.8).strokeColor('#cbd5e1').stroke()
      doc
        .font('Times-Roman')
        .fontSize(11.5)
        .fillColor('#334155')
        .text(`"${message}"`, 248, 160, { width: 292, height: 64, lineGap: 3 })

      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#64748b')
        .text('WITH LOVE FROM:', 236, 244)
      doc
        .font('Helvetica-Bold')
        .fontSize(12)
        .fillColor('#0f172a')
        .text(sender, 236, 257, { width: 316 })

      // Unique Code & Expiry Footer Box
      doc.roundedRect(236, 290, 316, 62, 8).fill(primaryBg)
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor('#fcd34d')
        .text('UNIQUE REDEMPTION CODE (SCAN OR PRESENT AT BAR)', 248, 300, { width: 292 })
      doc
        .font('Helvetica-Bold')
        .fontSize(17)
        .fillColor('#ffffff')
        .text(code, 248, 314, { width: 292 })
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#cbd5e1')
        .text(`${expires}  |  Partial balances honoured`, 248, 336, { width: 292 })

      // Bottom disclaimer
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor('#64748b')
        .text(
          'DEMO SAMPLE ONLY — NOT VALID FOR REAL PAYMENT. www.theshipinnporlockweir.co.uk  |  TA24 8PB',
          236,
          368,
          { width: 316, align: 'center' }
        )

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
