// Run: node tests/performance/live-pages.mjs   (reads the live site only; changes nothing)
// Page-load performance of the live public pages (read-only), as Lighthouse
// measures it: a phone on Slow 4G with a 4x slower CPU, and a desktop.
import { chromium } from '@playwright/test'

const BASE = 'https://jasmineskinclinic.com'
const PAGES = ['/', '/aestheticstudio', '/aestheticstudio/services', '/skinclinic', '/skinclinic/treatments', '/skinclinic/doctors', '/skinclinic/gallery']
const PROFILES = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, network: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }, cpu: 4 },
  desktop: { viewport: { width: 1440, height: 900 }, isMobile: false, network: null, cpu: 1 },
}

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const out = []
for (const [name, p] of Object.entries(PROFILES)) {
  const context = await browser.newContext({ viewport: p.viewport, isMobile: p.isMobile })
  const page = await context.newPage()
  // Once per browser tab: an init script added again for every page would count each shift several times.
  await page.addInitScript(() => {
    window.__lcp = 0
    window.__cls = 0
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__cls += e.value))).observe({ type: 'layout-shift', buffered: true })
  })
  // A fresh browser's first request meets the host's bot check.
  await page.goto(BASE, { waitUntil: 'load' }).catch(() => {})
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  if (p.network) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...p.network })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu })
  for (const path of PAGES) {
    const sizes = { js: 0, css: 0, img: 0, font: 0, api: 0, other: 0 }
    let count = 0
    const big = []
    const onResp = async (r) => {
      count++
      const len = Number(r.headers()['content-length'] ?? 0) || (await r.body().catch(() => Buffer.alloc(0))).length
      const t = r.request().resourceType()
      const key = t === 'script' ? 'js' : t === 'stylesheet' ? 'css' : t === 'image' ? 'img' : t === 'font' ? 'font' : /\/api\//.test(r.url()) ? 'api' : 'other'
      sizes[key] += len
      if (t === 'image' && len > 150_000) big.push(`${Math.round(len / 1024)}KB ${r.url().replace(BASE, '')}`)
    }
    page.on('response', onResp)
    const t0 = Date.now()
    await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 120_000 })
    const wall = Date.now() - t0
    await page.waitForTimeout(1500)
    const m = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0]
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]
      return { ttfb: Math.round(nav.responseStart), fcp: Math.round(fcp?.startTime ?? 0), lcp: Math.round(window.__lcp), cls: Number(window.__cls.toFixed(3)), dom: Math.round(nav.domContentLoadedEventEnd) }
    })
    page.off('response', onResp)
    const kb = (n) => Math.round(n / 1024)
    out.push({ profile: name, path, ...m, loaded_ms: wall, requests: count, total_kb: kb(Object.values(sizes).reduce((a, b) => a + b, 0)), js_kb: kb(sizes.js), css_kb: kb(sizes.css), img_kb: kb(sizes.img), font_kb: kb(sizes.font), api_kb: kb(sizes.api), big_images: big })
  }
  await context.close()
}
await browser.close()
console.table(out.map(({ big_images, ...r }) => r))
for (const r of out) if (r.big_images.length) console.log(r.profile, r.path, 'large images:', r.big_images.join(' | '))
