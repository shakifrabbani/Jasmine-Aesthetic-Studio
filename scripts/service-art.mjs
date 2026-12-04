// Generates one brand card (800×1000, the website's 4:5 service tile) per Studio service:
// crimson ground, the brand's gold arch, a gold line-art icon for the service, its category and name.
// usage (from the repo root, so @playwright/test resolves):
//   node scripts/service-art.mjs <out dir>
// <out dir>/services.json: [{ uuid, name, category }], e.g. from GET /api/v1/public/services.
// Writes <uuid>.jpg per service and manifest.json; attach each in Admin > Services > Edit > Image.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'

const OUT = process.argv[2]
mkdirSync(OUT, { recursive: true })
const ICONS_DIR = join(process.cwd(), 'node_modules', 'lucide-react', 'dist', 'esm', 'icons')
const SYMBOL = readFileSync(join(process.cwd(), 'src', 'assets', 'studio', 'studio-logo-symbol-gold.svg'), 'utf8')

// Each service's icon (lucide names), chosen for what the service is.
const ICON = {
  // Eyelash Extensions
  'Classic Eyelash': 'eye', 'Volume Eyelash': 'eye',
  // Waxing
  'Full Body': 'flame', 'Half Arm': 'hand', 'Full Arm': 'hand', 'Half Leg': 'footprints', 'Full Leg': 'footprints',
  // Wellness & Massage
  'Full Body Massage': 'hand-heart', 'Head Massage': 'flower-2', 'Foot Massage': 'footprints', 'Hand Massage': 'hand', 'Back Massage': 'waves-horizontal',
  // Nail Extensions
  'Gel X': 'wand-sparkles', Acrylics: 'gem', 'Polygel Nails': 'brush',
  // Hair Treatments
  Keratin: 'sparkles', 'Hair Botox': 'droplets', Rebonding: 'wind', Extenso: 'ribbon', Nanoplastia: 'leaf', Highlights: 'sun',
  Lowlights: 'moon', 'Hair Wash & Blow': 'wind', 'Hair Coloring': 'palette', 'Protein Wash': 'droplet', 'Hair Smoothening': 'feather',
  Balayage: 'paintbrush', 'Hair Cut': 'scissors',
  // Manicure & Pedicure
  Manicure: 'hand', Pedicure: 'footprints',
  // Party & Bridal Makeup
  'Party Makeup': 'star', 'Simple Soft Makeup': 'brush', 'Mehndi Makeup': 'flower', 'Barat Makeup': 'crown', 'Walima Makeup': 'gem', 'Nikkah Makeup': 'heart',
}
const FALLBACK_ICON = { 'Hair Treatments': 'sparkles', 'Party & Bridal Makeup': 'brush', Waxing: 'droplet', 'Wellness & Massage': 'hand-heart' }

const iconSvg = async (name) => {
  const { __iconNode } = await import(pathToFileURL(join(ICONS_DIR, `${name}.mjs`)).href)
  const body = __iconNode.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="0.65" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const sparkle = (x, y, size, opacity) =>
  `<svg class="spark" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px;opacity:${opacity}" viewBox="0 0 24 24"><path d="M12 0 L14 10 L24 12 L14 14 L12 24 L10 14 L0 12 L10 10 Z" fill="#d2ac67"/></svg>`

const page = (service, icon) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600&family=Cormorant+Garamond:ital,wght@1,500&family=Montserrat:wght@500;600&display=swap" rel="stylesheet">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:800px;height:1000px;overflow:hidden}
  .card{position:relative;width:800px;height:1000px;overflow:hidden;
    background:radial-gradient(120% 80% at 50% 30%, #9a1826 0%, #7e0f1b 38%, #5e0b14 68%, #45080f 100%)}
  .grain{position:absolute;inset:0;background:repeating-linear-gradient(45deg, rgba(210,172,103,.035) 0 2px, transparent 2px 14px)}
  .watermark{position:absolute;right:-120px;top:-90px;width:520px;opacity:.07}
  .watermark svg{width:100%;height:auto}
  .arch{position:absolute;left:170px;top:110px;width:460px;height:560px;border:2px solid rgba(210,172,103,.85);border-radius:230px 230px 18px 18px;
    background:radial-gradient(90% 70% at 50% 40%, rgba(247,236,234,.10), rgba(247,236,234,.02) 70%)}
  .arch::after{content:'';position:absolute;inset:14px;border:1px solid rgba(210,172,103,.45);border-radius:216px 216px 10px 10px}
  .icon{position:absolute;left:250px;top:240px;width:300px;height:300px;color:#e7c98a;filter:drop-shadow(0 0 18px rgba(210,172,103,.35))}
  .icon svg{width:100%;height:100%}
  .spark{position:absolute}
  .text{position:absolute;left:60px;right:60px;top:${service.name.length > 16 ? 690 : 704}px;text-align:center}
  .cat{font:600 17px/1 Montserrat,sans-serif;letter-spacing:.34em;text-transform:uppercase;color:rgba(247,236,234,.72)}
  .name{margin-top:18px;font:600 ${service.name.length > 16 ? 50 : 60}px/1.1 Cinzel,serif;letter-spacing:.06em;color:#f1d9a4}
  .rule{margin:22px auto 0;display:flex;align-items:center;justify-content:center;gap:14px}
  .rule i{display:block;width:90px;height:1px;background:#d2ac67;opacity:.8}
  .rule b{display:block;width:10px;height:10px;background:#d2ac67;transform:rotate(45deg)}
  .brand{position:absolute;left:0;right:0;bottom:44px;text-align:center;font:italic 500 26px/1 'Cormorant Garamond',serif;letter-spacing:.06em;color:rgba(241,217,164,.85)}
</style></head><body><div class="card">
  <div class="grain"></div>
  <div class="watermark">${SYMBOL}</div>
  <div class="arch"></div>
  <div class="icon">${icon}</div>
  ${sparkle(200, 170, 34, 0.9)}${sparkle(560, 236, 22, 0.75)}${sparkle(586, 560, 28, 0.7)}${sparkle(214, 600, 16, 0.6)}
  <div class="text">
    <p class="cat">${esc(service.category)}</p>
    <p class="name">${esc(service.name)}</p>
    <div class="rule"><i></i><b></b><i></i></div>
  </div>
  <p class="brand">Jasmine Aesthetic Studio</p>
</div></body></html>`

const services = JSON.parse(readFileSync(join(OUT, 'services.json'), 'utf8'))
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const tab = await browser.newPage({ viewport: { width: 800, height: 1000 }, deviceScaleFactor: 1 })
const manifest = []
for (const service of services) {
  const iconName = ICON[service.name] ?? FALLBACK_ICON[service.category] ?? 'sparkles'
  await tab.setContent(page(service, await iconSvg(iconName)), { waitUntil: 'networkidle' })
  await tab.evaluate(() => document.fonts.ready)
  const file = `${service.uuid}.jpg`
  await tab.screenshot({ path: join(OUT, file), type: 'jpeg', quality: 92 })
  manifest.push({ uuid: service.uuid, name: service.name, category: service.category, icon: iconName, file })
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
await browser.close()
console.log(`made ${manifest.length} cards`)
