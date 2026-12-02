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

    const banknotePath = path.join(process.cwd(), 'public', 'icons', 'ship-inn-voucher-bg.jpg')
    const banknoteBuf = fs.existsSync(banknotePath) ? fs.readFileSync(banknotePath) : null
    const logoPath = path.join(process.cwd(), 'public', 'icons', 'ship-inn-email-logo.png')
    const logoBuf = fs.existsSync(logoPath) ? fs.readFileSync(logoPath) : null

    const isChristmas = theme === 'christmas'
    const isBirthday = theme === 'birthday'
    const isBanknote = !isChristmas && !isBirthday

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      // Landscape A5 (595 x 420 pt) — ideal for printing or gifting in a card envelope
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

      if (isBanknote && banknoteBuf) {
        // =====================================================================
        // BANKNOTE EDITION (Uses Ship Voucher.jpg 1600x893 + Built-in Box + QR & T&Cs)
        // =====================================================================
        const parchment = '#FAF6E9'
        const inkNavy = '#1b2b44'
        const gold = '#b45309'

        doc.rect(0, 0, 595, 420).fill('#ffffff')
        doc.rect(10, 10, 575, 400).fill(parchment)

        // Top Banknote Artwork (exact 1600x893 ratio => 575 x 321 pt)
        doc.image(banknoteBuf, 10, 10, { width: 575, height: 321 })

        // Stamp £ Value, Recipient & Code cleanly INSIDE the banknote's built-in ornate dotted box
        // Dotted box sits at x: 162..432 (w=270), y: 204..264 (h=60)
        doc
          .font('Times-Bold')
          .fontSize(28)
          .fillColor(inkNavy)
          .text(`\u00A3${amount.toFixed(2)}`, 168, 217, { width: 106, align: 'center' })

        // Vertical divider inside the dotted box
        doc.moveTo(278, 210).lineTo(278, 258).lineWidth(0.9).strokeColor('#94a3b8').stroke()

        doc
          .font('Helvetica-Bold')
          .fontSize(7)
          .fillColor('#64748b')
          .text('PRESENTED TO:', 286, 211, { width: 140 })
        doc
          .font('Times-Bold')
          .fontSize(13)
          .fillColor(inkNavy)
          .text(recipient, 286, 221, { width: 140, ellipsis: true })
        doc
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .fillColor(gold)
          .text(code, 286, 240, { width: 140 })
        doc
          .font('Helvetica')
          .fontSize(7)
          .fillColor('#475569')
          .text(expires, 286, 252, { width: 140 })

        // Subtle DEMO stamp at top-right inside frame
        doc.roundedRect(472, 20, 96, 17, 4).fill('#fef3c7')
        doc
          .font('Helvetica-Bold')
          .fontSize(7)
          .fillColor('#92400e')
          .text('DEMO PREVIEW', 472, 25, { width: 96, align: 'center' })

        // Bottom Parchment Strip: Personal Message + T&Cs (Left) & Real QR Code (Right)
        doc.rect(10, 331, 575, 79).fill(parchment).lineWidth(1.5).strokeColor(inkNavy).stroke()

        doc
          .font('Times-Roman')
          .fontSize(9.5)
          .fillColor('#1e293b')
          .text(`"${message}"  — From ${sender}`, 20, 338, { width: 465, height: 28, lineGap: 1.5 })

        doc
          .font('Helvetica-Bold')
          .fontSize(6.5)
          .fillColor(inkNavy)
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
          .fillColor(inkNavy)
          .text('SCAN AT BAR', 496, 396, { width: 82, align: 'center' })
      } else {
        // =====================================================================
        // CHRISTMAS / BIRTHDAY EDITION (Luxury Split Card + Real QR Code)
        // =====================================================================
        const primaryBg = isChristmas ? '#5b0f1b' : '#113b47'
        const accentGold = '#d97706'
        const lightTint = isChristmas ? '#fff7f7' : '#f0fdfa'

        doc.rect(0, 0, 595, 420).fill('#ffffff')
        doc.rect(14, 14, 567, 392).lineWidth(3).strokeColor(primaryBg).stroke()
        doc.rect(20, 20, 555, 380).lineWidth(1.2).strokeColor(accentGold).stroke()

        // Left decorative header band
        doc.rect(20, 20, 190, 380).fill(primaryBg)
        doc.rect(210, 20, 3, 380).fill(accentGold)

        if (logoBuf) {
          doc.circle(115, 86, 40).fill('#ffffff')
          doc.image(logoBuf, 83, 54, { width: 64, height: 64 })
        }

        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor('#fcd34d')
          .text('EST. 15TH CENTURY', 28, 140, { width: 174, align: 'center' })

        doc
          .font('Times-Bold')
          .fontSize(20)
          .fillColor('#ffffff')
          .text('The Ship Inn', 28, 156, { width: 174, align: 'center' })

        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor('#cbd5e1')
          .text('PORLOCK WEIR HARBOUR\nEXMOOR NATIONAL PARK', 28, 184, { width: 174, align: 'center' })

        doc.roundedRect(40, 226, 150, 62, 8).fill('#ffffff')
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor('#64748b')
          .text('VOUCHER VALUE', 40, 236, { width: 150, align: 'center' })
        doc
          .font('Times-Bold')
          .fontSize(28)
          .fillColor(primaryBg)
          .text(`\u00A3${amount.toFixed(2)}`, 40, 250, { width: 150, align: 'center' })

        doc
          .font('Helvetica')
          .fontSize(8)
          .fillColor('#cbd5e1')
          .text('Redeemable on Dining,\nDrinks & Overnight Stays\nTel: 01643 863288', 28, 308, {
            width: 174,
            align: 'center',
            lineGap: 3
          })

        // Right content panel
        doc.rect(213, 20, 362, 380).fill(lightTint)

        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(accentGold)
          .text(isChristmas ? 'FESTIVE GIFT VOUCHER' : 'CELEBRATION GIFT VOUCHER', 234, 38, { width: 220 })

        doc
          .font('Times-Bold')
          .fontSize(23)
          .fillColor(primaryBg)
          .text(isChristmas ? 'Christmas by the Sea' : 'A Gift by the Sea', 234, 54, { width: 320 })

        doc.roundedRect(452, 34, 104, 20, 4).fill('#fef3c7')
        doc
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor('#92400e')
          .text('DEMO PREVIEW', 452, 40, { width: 104, align: 'center' })

        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor('#64748b')
          .text('PRESENTED TO:', 234, 94)
        doc
          .font('Times-Bold')
          .fontSize(17)
          .fillColor('#0f172a')
          .text(recipient, 234, 106, { width: 320 })

        doc.roundedRect(234, 134, 322, 74, 8).fill('#ffffff').lineWidth(0.8).strokeColor('#cbd5e1').stroke()
        doc
          .font('Times-Roman')
          .fontSize(11)
          .fillColor('#334155')
          .text(`"${message}"`, 246, 145, { width: 298, height: 54, lineGap: 2.5 })

        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor('#64748b')
          .text(`WITH LOVE FROM:  ${sender}`, 234, 218, { width: 320 })

        // Bottom Code + REAL SCANNABLE QR CODE side by side
        doc.roundedRect(234, 242, 214, 114, 8).fill(primaryBg)
        doc
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor('#fcd34d')
          .text('UNIQUE REDEMPTION CODE', 246, 256)
        doc
          .font('Helvetica-Bold')
          .fontSize(15)
          .fillColor('#ffffff')
          .text(code, 246, 272)
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor('#cbd5e1')
          .text(`${expires}\nPartial balances honoured\nwww.theshipinnporlockweir.co.uk`, 246, 300, {
            width: 192,
            lineGap: 3
          })

        doc.roundedRect(456, 242, 100, 114, 8).fill('#ffffff').lineWidth(1).strokeColor('#cbd5e1').stroke()
        doc.image(qrBuf, 464, 248, { width: 84, height: 84 })
        doc
          .font('Helvetica-Bold')
          .fontSize(7)
          .fillColor(primaryBg)
          .text('SCAN AT BAR', 456, 336, { width: 100, align: 'center' })
        doc
          .font('Helvetica')
          .fontSize(6)
          .fillColor('#64748b')
          .text('TO REDEEM', 456, 345, { width: 100, align: 'center' })

        doc
          .font('Helvetica')
          .fontSize(6.5)
          .fillColor('#64748b')
          .text(
            'T&Cs: Valid 12 months on dining, drinks & stays at The Ship Inn, Porlock Weir (TA24 8PB). Partial balances honoured; non-refundable & no cash alternative. Advance booking advised (01643 863288). DEMO SAMPLE ONLY.',
            234,
            366,
            { width: 322, align: 'center', lineGap: 1.5 }
          )
      }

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
