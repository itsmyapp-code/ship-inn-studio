import puppeteer from 'puppeteer'
import fs from 'fs'
import path from 'path'

const BASE_URL = 'https://www.theshipinnporlockweir.co.uk'
const OUT_DIR = 'C:/Users/mcozens/.gemini/antigravity/brain/e5463797-c943-4e43-9d65-f99c29f86a55/manual_shots'

async function captureScreenshots() {
  fs.mkdirSync(OUT_DIR, { recursive: true })

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  })

  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 920, deviceScaleFactor: 2 })

  // 1. Capture /admin login screen (dismiss cookie banner first for spotless screenshots)
  console.log('1. Capturing /admin login screen...')
  await page.goto(`${BASE_URL}/admin`, { waitUntil: 'networkidle2', timeout: 30000 })
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'))
    const accept = btns.find((b) => (b.textContent || '').includes('Accept All'))
    if (accept) accept.click()
  })
  await new Promise((r) => setTimeout(r, 600))
  await page.screenshot({ path: path.join(OUT_DIR, '01_admin_login.png') })

  // Sign in via /api/admin-auth inside browser context (try 123456 first, then default)
  const loggedIn = await page.evaluate(async () => {
    for (const code of ['123456', 'theshipinnta248pb!']) {
      const res = await fetch('/api/admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: code })
      })
      if (res.ok) return code
    }
    return null
  })
  console.log('Authenticated with passcode:', loggedIn ? 'YES' : 'FAILED')

  // 2. Capture unlocked /admin hub (clean viewport framing all 6 cards)
  console.log('2. Capturing unlocked /admin hub...')
  await page.goto(`${BASE_URL}/admin`, { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 1000))
  await page.screenshot({ path: path.join(OUT_DIR, '02_admin_hub.png') })

  // 3. Capture /admin/menus
  console.log('3. Capturing /admin/menus...')
  await page.goto(`${BASE_URL}/admin/menus`, { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 1000))
  await page.screenshot({ path: path.join(OUT_DIR, '03_menus.png') })

  // 4. Capture /admin/gallery
  console.log('4. Capturing /admin/gallery...')
  await page.goto(`${BASE_URL}/admin/gallery`, { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 1200))
  await page.screenshot({ path: path.join(OUT_DIR, '04_gallery.png') })

  // 5. Capture /staff (already unlocked via admin session!)
  console.log('5. Capturing /staff Create Post...')
  await page.goto(`${BASE_URL}/staff`, { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 1200))
  await page.screenshot({ path: path.join(OUT_DIR, '05_staff.png') })

  // 6. Capture /admin/testimonials (with DEMO ONLY banner)
  console.log('6. Capturing /admin/testimonials...')
  await page.goto(`${BASE_URL}/admin/testimonials`, { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 1200))
  await page.screenshot({ path: path.join(OUT_DIR, '06_testimonials.png') })

  // 7. Capture /demo-shipwreck-7924 (with DEMO ONLY banner)
  console.log('7. Capturing /demo-shipwreck-7924...')
  await page.goto(`${BASE_URL}/demo-shipwreck-7924`, { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 1500))
  await page.screenshot({ path: path.join(OUT_DIR, '07_shipwreck.png') })

  // 8. Capture /admin/campaigns (Merry Christmas Video template + Choose Photo & Choose Video + Live Preview)
  console.log('8. Capturing /admin/campaigns (Merry Christmas Video template & Photo/Video Uploader)...')
  await page.goto(`${BASE_URL}/admin/campaigns`, { waitUntil: 'networkidle2', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 1500))
  await page.evaluate(() => {
    const sel = document.querySelector('select')
    if (sel) {
      sel.value = 'merrychristmas'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await new Promise((r) => setTimeout(r, 1200))
  await page.evaluate(() => {
    window.scrollTo(0, 420)
  })
  await new Promise((r) => setTimeout(r, 500))
  await page.screenshot({ path: path.join(OUT_DIR, '08_campaigns_studio.png') })

  // 9. Capture /admin/campaigns scrolled down to Audience Filter (All vs Locals), Test Email & 3-Step Safety Lock
  console.log('9. Capturing /admin/campaigns (Locals filter, Test Email & 3-Step Safety Lock)...')
  await page.evaluate(() => {
    const target = Array.from(document.querySelectorAll('h2, h3, label, div, button')).find((el) =>
      (el.textContent || '').includes('Locals Only')
    )
    if (target) {
      target.scrollIntoView({ behavior: 'instant', block: 'center' })
    } else {
      window.scrollTo(0, 1450)
    }
  })
  await new Promise((r) => setTimeout(r, 800))
  await page.screenshot({ path: path.join(OUT_DIR, '09_campaigns_schedule.png') })

  await browser.close()
  console.log('All 9 screenshots saved to:', OUT_DIR)
}

captureScreenshots().catch((err) => {
  console.error('Screenshot capture failed:', err)
  process.exit(1)
})
