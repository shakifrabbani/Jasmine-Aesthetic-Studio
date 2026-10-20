import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paperWidthOf, printLayout, printableWidthOf, receiptPageSize } from '../src/lib/paper.js'
import { formatPhone } from '../src/lib/format.js'
import { driverPaperFor, receiptPrintOptions } from '../electron/print.js'
import { parseGeometry } from '../electron/printerGeometry.js'

// What the POS-80 driver on the dev till reports (hundredths of an inch).
const POS80 = { printer: 'POS-80', paper: 'ZPrinter Paper(80 x 3276mm)', paperWidth: 283, paperHeight: 12897, printableX: 0, printableWidth: 283, landscape: false, papers: '283x826,283x1169,283x12897' }
// Its own paper sizes, in microns.
const POS80_PAPERS = [
  { widthMicrons: 71_882, heightMicrons: 209_804 },
  { widthMicrons: 71_882, heightMicrons: 296_926 },
  { widthMicrons: 71_882, heightMicrons: 3_275_838 },
]

test('the driver’s answer is read in millimetres; anything that is not a receipt printer is ignored', () => {
  assert.deepEqual(parseGeometry(JSON.stringify(POS80)), { printer: 'POS-80', paper: 'ZPrinter Paper(80 x 3276mm)', paperWidthMm: 71.9, printableWidthMm: 71.9, printableLeftMm: 0, papers: POS80_PAPERS })
  // An A4 office printer, nonsense, landscape: not used.
  for (const bad of ['{}', '', 'not json', JSON.stringify({ ...POS80, paperWidth: 827, printableWidth: 800 }), JSON.stringify({ ...POS80, landscape: true }), JSON.stringify({ ...POS80, printableWidth: 50 })]) {
    assert.equal(parseGeometry(bad), null, bad)
  }
})

test('the receipt is laid out as wide as the printer prints — never wider', () => {
  const driver72 = parseGeometry(JSON.stringify(POS80))
  // An 80 mm printer whose driver is set to 58 mm paper (the branch photo): 48 mm printable.
  const driver48 = { printer: 'POS-80', paper: '58mm', paperWidthMm: 58, printableWidthMm: 48, printableLeftMm: 5 }

  assert.deepEqual(printLayout('auto', driver72), { widthMm: 71.5, pageWidthMm: 71.9, offsetMm: 0, fromPrinter: true })
  // The till says "80 mm roll", the driver prints 48 mm: 48 mm wins.
  assert.deepEqual(printLayout(80, driver48), { widthMm: 48, pageWidthMm: 48, offsetMm: 0, fromPrinter: true })
  assert.deepEqual(printLayout('auto', driver48), { widthMm: 48, pageWidthMm: 58, offsetMm: 5, fromPrinter: true })
  // A roll setting can narrow a wide driver — and then the page is exactly the
  // receipt's width.
  assert.deepEqual(printLayout(58, driver72), { widthMm: 48, pageWidthMm: 48, offsetMm: 0, fromPrinter: true })
  assert.deepEqual(printLayout(80, driver72), { widthMm: 71.5, pageWidthMm: 71.5, offsetMm: 0, fromPrinter: true })
  // Driver unknown: the roll setting, as before.
  assert.deepEqual(printLayout(80, null), { widthMm: 72, pageWidthMm: 72, offsetMm: 0, fromPrinter: false })
  assert.deepEqual(printLayout(58, null), { widthMm: 48, pageWidthMm: 48, offsetMm: 0, fromPrinter: false })
  assert.equal(printLayout(undefined, null).widthMm, 72)
})

test('settings: Automatic by default, 80 / 58 kept as chosen', () => {
  assert.equal(paperWidthOf(undefined), 'auto')
  assert.equal(paperWidthOf('auto'), 'auto')
  assert.equal(paperWidthOf('58'), 58)
  assert.equal(paperWidthOf(80), 80)
  assert.equal(paperWidthOf(57), 'auto')
  assert.equal(printableWidthOf(58), 48)
  assert.equal(printableWidthOf('auto'), 72)
})

test('the page is exactly as long as the receipt, plus room for the cutter', () => {
  // 600 CSS px = 158.75 mm → 159 + 8 = 167 mm.
  assert.deepEqual(receiptPageSize(72, 600), { widthMicrons: 72_000, heightMicrons: 167_000 })
  assert.equal(receiptPageSize(58, 600).widthMicrons, 58_000)
  assert.equal(receiptPageSize(72, 0).heightMicrons, 40_000)
  assert.equal(receiptPageSize(48, Number.NaN).heightMicrons, 40_000)
  assert.equal(receiptPageSize(72, 10_000_000).heightMicrons, 3_000_000)
})

test('the silent print spells out the page, no margins, black only', () => {
  assert.deepEqual(receiptPrintOptions({ widthMicrons: 72_000, heightMicrons: 167_000 }, 'POS-80'), {
    silent: true,
    printBackground: true,
    color: false,
    margins: { marginType: 'none' },
    deviceName: 'POS-80',
    pageSize: { width: 72_000, height: 167_000 },
  })
})

test('no measured page (or nonsense) falls back to the printer default; no printer = OS default', () => {
  for (const bad of [undefined, null, {}, { widthMicrons: 5, heightMicrons: 167_000 }, { widthMicrons: 72_000, heightMicrons: 1e9 }, { widthMicrons: 'x' }]) {
    assert.equal('pageSize' in receiptPrintOptions(bad, 'POS-80'), false, JSON.stringify(bad))
  }
  assert.equal('deviceName' in receiptPrintOptions(undefined, null), false)
  assert.equal('pageSize' in receiptPrintOptions(undefined, 'POS-80', POS80_PAPERS), false)
})

test('paper sizes the driver lists are kept; landscape, A4-wide and nonsense ones are not', () => {
  const papers = (list) => parseGeometry(JSON.stringify({ ...POS80, papers: list })).papers
  assert.deepEqual(papers('283x826,827x1169,1169x827,x,,283x'), [{ widthMicrons: 71_882, heightMicrons: 209_804 }])
  assert.deepEqual(papers(undefined), [])
})

// The POS-80 driver prints the full 72 mm only on its own paper lengths
// (210 / 297 / 3276 mm); any other length came out as the middle 48 mm.
test('on a driver with its own roll paper, the receipt prints on the shortest one it fits', () => {
  const page = (heightMicrons) => receiptPrintOptions({ widthMicrons: 71_900, heightMicrons }, 'POS-80', POS80_PAPERS).pageSize
  assert.deepEqual(page(167_000), { width: 71_882, height: 209_804 })
  assert.deepEqual(page(209_804), { width: 71_882, height: 209_804 })
  assert.deepEqual(page(250_000), { width: 71_882, height: 296_926 })
  assert.deepEqual(page(900_000), { width: 71_882, height: 3_275_838 })
  // A roll setting a little narrower (71.5 mm) still uses the driver's paper.
  assert.deepEqual(receiptPrintOptions({ widthMicrons: 71_500, heightMicrons: 167_000 }, 'POS-80', POS80_PAPERS).pageSize, { width: 71_882, height: 209_804 })
})

// On the POS-80 driver a made-up 48 mm page printed blank.
test('a receipt narrower than every driver paper goes on the narrowest wider one', () => {
  assert.deepEqual(receiptPrintOptions({ widthMicrons: 48_000, heightMicrons: 167_000 }, 'POS-80', POS80_PAPERS).pageSize, { width: 71_882, height: 209_804 })
  const wide = [{ widthMicrons: 80_010, heightMicrons: 210_312 }, { widthMicrons: 71_882, heightMicrons: 297_180 }, { widthMicrons: 71_882, heightMicrons: 210_312 }]
  assert.deepEqual(driverPaperFor(48_000, 100_000, wide), { widthMicrons: 71_882, heightMicrons: 210_312 })
})

test('no driver papers listed, or none wide or long enough: the measured page, as before', () => {
  assert.deepEqual(receiptPrintOptions({ widthMicrons: 72_000, heightMicrons: 167_000 }, 'POS-80', undefined).pageSize, { width: 72_000, height: 167_000 })
  assert.deepEqual(receiptPrintOptions({ widthMicrons: 100_000, heightMicrons: 167_000 }, 'POS-80', POS80_PAPERS).pageSize, { width: 100_000, height: 167_000 })
  assert.equal(driverPaperFor(72_000, 4_000_000, POS80_PAPERS), null)
  assert.equal(driverPaperFor(72_000, 100_000, 'nonsense'), null)
  // 80 mm-wide papers are not mistaken for the 72 mm head.
  assert.deepEqual(driverPaperFor(71_900, 100_000, [{ widthMicrons: 80_010, heightMicrons: 210_312 }, { widthMicrons: 71_882, heightMicrons: 297_180 }]), { widthMicrons: 71_882, heightMicrons: 297_180 })
})

test('phone numbers on the bill are grouped for reading; anything else as entered', () => {
  assert.equal(formatPhone('03014965717'), '0301 4965717')
  assert.equal(formatPhone('0399-9898989'), '0399 9898989')
  assert.equal(formatPhone('+92 301 4965717'), '+92 301 4965717')
  assert.equal(formatPhone('923014965717'), '+92 301 4965717')
  assert.equal(formatPhone(' 042 111 222 '), '042 111 222')
  assert.equal(formatPhone(null), '')
})
