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
        // BANKNOTE EDITION (Uses ship-inn-voucher-bg.jpg + Parchment QR Stub)
        // =====================================================================
        const parchment = '#FAF6E9'
        const inkNavy = '#1b2b44'
        const gold = '#b45309'

        doc.rect(0, 0, 595, 420).fill('#ffffff')
        doc.rect(10, 10, 575, 400).fill(parchment)

        // Top Banknote Artwork (exact 1600x679 ratio => 575 x 244 pt)
        doc.image(banknoteBuf, 10, 10, { width: 575, height: 244 })

        // Stamp £ Value cleanly in the open parchment space at the bottom-center of the banknote
        doc.roundedRect(222, 186, 150, 44, 6).fill('#FAF6E9').lineWidth(1.5).strokeColor(inkNavy).stroke()
        doc
          .font('Times-Bold')
          .fontSize(26)
          .fillColor(inkNavy)
          .text(`\u00A3${amount.toFixed(2)}`, 222, 195, { width: 150, align: 'center' })

        // Subtle DEMO stamp at top-right inside frame
        doc.roundedRect(468, 22, 98, 18, 4).fill('#fef3c7')
        doc
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor('#92400e')
          .text('DEMO PREVIEW', 468, 27.5, { width: 98, align: 'center' })

        // Matching Navy & Gold Double Border around bottom parchment voucher stub
        doc.rect(10, 254, 575, 156).lineWidth(2).strokeColor(inkNavy).stroke()
        doc.rect(14, 258, 567, 148).lineWidth(0.8).strokeColor(gold).stroke()

        // Left & Center Personalisation Details
        doc
          .font('Helvetica-Bold')
          .fontSize(8)
          .fillColor('#64748b')
          .text('PRESENTED TO:', 26, 268)
        doc
          .font('Times-Bold')
          .fontSize(17)
          .fillColor(inkNavy)
          .text(recipient, 26, 279, { width: 410 })

        doc
          .font('Times-Roman')
          .fontSize(10.5)
          .fillColor('#334155')
          .text(`"${message}"`, 26, 302, { width: 410, height: 38, lineGap: 2 })

        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor('#475569')
          .text(`From: ${sender}   |   ${expires}`, 26, 344, { width: 410 })

        // Unique Banknote Serial / Redemption Code bar
        doc.roundedRect(26, 360, 404, 34, 6).fill(inkNavy)
        doc
          .font('Helvetica-Bold')
          .fontSize(7)
          .fillColor('#fcd34d')
          .text('UNIQUE VOUCHER CODE (PRESENT OR SCAN QR AT THE BAR)', 36, 366)
        doc
          .font('Helvetica-Bold')
          .fontSize(13.5)
          .fillColor('#ffffff')
          .text(code, 36, 376)
        doc
          .font('Helvetica')
          .fontSize(7.5)
          .fillColor('#cbd5e1')
          .text('Tel: 01643 863288  |  Partial balances honoured', 210, 379, { width: 210, align: 'right' })

        // Right: REAL SCANNABLE QR CODE BOX
        doc.roundedRect(450, 266, 118, 128, 8).fill('#ffffff').lineWidth(1).strokeColor('#cbd5e1').stroke()
        doc.image(qrBuf, 461, 273, { width: 96, height: 96 })
        doc
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor(inkNavy)
          .text('SCAN AT BAR', 450, 373, { width: 118, align: 'center' })
        doc
          .font('Helvetica')
          .fontSize(6.5)
          .fillColor('#64748b')
          .text('TO VERIFY & REDEEM', 450, 383, { width: 118, align: 'center' })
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
          .fontSize(7.5)
          .fillColor('#64748b')
          .text('DEMO SAMPLE ONLY — NOT VALID FOR REAL PAYMENT. The Ship Inn, Porlock Weir, TA24 8PB', 234, 372, {
            width: 322,
            align: 'center'
          })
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
