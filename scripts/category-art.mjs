// Generates one square brand card (800×800, the till's category tile) per menu category:
// crimson ground, the brand's gold arch and symbol, and a gold line-art icon for the category.
// No words on the card: the till writes the category's name and size under and over it.
// usage (from the repo root, so @playwright/test resolves):
//   node scripts/category-art.mjs <out dir>
// <out dir>/categories.json: [{ uuid, name, brand: 'studio' | 'clinic' }].
// Writes <uuid>.jpg per category and manifest.json; attach each in the admin panel
// (Catalogue → Categories for the Studio, Skin Clinic → Treatment Categories for the clinic).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'

const OUT = process.argv[2]
mkdirSync(OUT, { recursive: true })
const ICONS_DIR = join(process.cwd(), 'node_modules', 'lucide-react', 'dist', 'esm', 'icons')
const SYMBOL = {
  studio: readFileSync(join(process.cwd(), 'src', 'assets', 'studio', 'studio-logo-symbol-gold.svg'), 'utf8'),
  clinic: readFileSync(join(process.cwd(), 'src', 'assets', 'clinic', 'logo-symbol-gold.svg'), 'utf8'),
}

// Each category's icon (lucide names), chosen for what is in it.
const ICON = {
  // Studio
  'Manicure & Pedicure': 'hand',
  Waxing: 'droplets',
  'Wellness & Massage': 'hand-heart',
  'Nail Extensions': 'gem',
  'Eyelash Extensions': 'eye',
  'Party & Bridal Makeup': 'crown',
  'Hair Treatments': 'scissors',
  Threading: 'wand-sparkles',
  // Skin Clinic
  'Skin & Aesthetic Treatments': 'sparkles',
  'Laser Hair Removal': 'zap',
  'Laser Treatments': 'sun',
  'Facial Treatments': 'scan-face',
  'PRP & Mesotherapy': 'syringe',
}

const iconSvg = async (name) => {
  const { __iconNode } = await import(pathToFileURL(join(ICONS_DIR, `${name}.mjs`)).href)
  const body = __iconNode.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="0.65" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
}
const sparkle = (x, y, size, opacity) =>
  `<svg class="spark" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px;opacity:${opacity}" viewBox="0 0 24 24"><path d="M12 0 L14 10 L24 12 L14 14 L12 24 L10 14 L0 12 L10 10 Z" fill="#d2ac67"/></svg>`

const page = (symbol, icon) => `<!doctype html><html><head><meta charset="utf-8">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:800px;height:800px;overflow:hidden}
  .card{position:relative;width:800px;height:800px;overflow:hidden;
    background:radial-gradient(110% 90% at 50% 38%, #9a1826 0%, #7e0f1b 40%, #5e0b14 72%, #45080f 100%)}
  .grain{position:absolute;inset:0;background:repeating-linear-gradient(45deg, rgba(210,172,103,.035) 0 2px, transparent 2px 14px)}
  .watermark{position:absolute;right:-110px;top:-80px;width:440px;opacity:.07}
  .watermark svg{width:100%;height:auto}
  .arch{position:absolute;left:190px;top:80px;width:420px;height:560px;border:2px solid rgba(210,172,103,.85);border-radius:210px 210px 18px 18px;
    background:radial-gradient(90% 70% at 50% 42%, rgba(247,236,234,.11), rgba(247,236,234,.02) 70%)}
  .arch::after{content:'';position:absolute;inset:14px;border:1px solid rgba(210,172,103,.45);border-radius:196px 196px 10px 10px}
  .icon{position:absolute;left:260px;top:210px;width:280px;height:280px;color:#e7c98a;filter:drop-shadow(0 0 18px rgba(210,172,103,.35))}
  .icon svg{width:100%;height:100%}
  .spark{position:absolute}
  .rule{position:absolute;left:0;right:0;top:690px;display:flex;align-items:center;justify-content:center;gap:16px}
  .rule i{display:block;width:120px;height:1px;background:#d2ac67;opacity:.8}
  .rule b{display:block;width:12px;height:12px;background:#d2ac67;transform:rotate(45deg)}
</style></head><body><div class="card">
  <div class="grain"></div>
  <div class="watermark">${symbol}</div>
  <div class="arch"></div>
  <div class="icon">${icon}</div>
  ${sparkle(222, 150, 34, 0.9)}${sparkle(548, 214, 22, 0.75)}${sparkle(560, 540, 28, 0.7)}${sparkle(236, 570, 16, 0.6)}
  <div class="rule"><i></i><b></b><i></i></div>
</div></body></html>`

const categories = JSON.parse(readFileSync(join(OUT, 'categories.json'), 'utf8'))
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const tab = await browser.newPage({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 1 })
const manifest = []
for (const category of categories) {
  const iconName = ICON[category.name] ?? 'sparkles'
  await tab.setContent(page(SYMBOL[category.brand] ?? SYMBOL.studio, await iconSvg(iconName)))
  const file = `${category.uuid}.jpg`
  await tab.screenshot({ path: join(OUT, file), type: 'jpeg', quality: 92 })
  manifest.push({ ...category, icon: iconName, file })
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2))
await browser.close()
console.log(`made ${manifest.length} cards`)
