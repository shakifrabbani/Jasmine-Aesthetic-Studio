// Run: node tests/performance/layout-shifts.mjs [base url] [path…]
// Which elements move while a page loads (Cumulative Layout Shift), biggest first.
// Reads pages only. Default: the live site's pages with the worst shift.
import { chromium } from '@playwright/test'

const [base = 'https://jasmineskinclinic.com', ...paths] = process.argv.slice(2)
const PAGES = paths.length ? paths : ['/skinclinic/doctors', '/aestheticstudio/services', '/skinclinic/treatments', '/skinclinic/gallery']
const browser = await chromium.launch({ channel: 'msedge', headless: true })
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800 })
  const page = await context.newPage()
  await page.goto(base, { waitUntil: 'load' }).catch(() => {})
  // On a phone: Slow 4G and a 4x slower CPU, as Lighthouse's mobile run (content arrives in steps).
  // A first visit: nothing cached (fonts and pictures arrive late, as for a new visitor).
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  if (w < 800) {
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  }
  await page.addInitScript(() => {
    window.__shifts = []
    const describe = (n) => (n && n.nodeType === 1 ? `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : ''}.${String(n.className?.baseVal ?? n.className).split(' ').slice(0, 4).join('.')}` : String(n?.nodeName))
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => {
        if (e.hadRecentInput) return
        window.__shifts.push({ at: Math.round(e.startTime), value: Number(e.value.toFixed(4)), moved: (e.sources ?? []).map((s) => `${describe(s.node)} ${Math.round(s.previousRect.y)}→${Math.round(s.currentRect.y)}`).slice(0, 3) })
      }),
    ).observe({ type: 'layout-shift', buffered: true })
  })
  for (const path of PAGES) {
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1500)
    const shifts = await page.evaluate(() => window.__shifts)
    const total = shifts.reduce((s, x) => s + x.value, 0)
    console.log(`\n${w}px ${path}: CLS ${total.toFixed(3)} in ${shifts.length} shifts`)
    for (const s of [...shifts].sort((a, b) => b.value - a.value).slice(0, 4)) console.log(`  ${s.value} at ${s.at}ms: ${s.moved.join(' ; ')}`)
  }
  await context.close()
}
await browser.close()
