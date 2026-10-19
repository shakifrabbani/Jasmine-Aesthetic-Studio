import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paperWidthOf, printLayout, printableWidthOf, receiptPageSize } from '../src/lib/paper.js'
import { receiptPrintOptions } from '../electron/print.js'
import { parseGeometry } from '../electron/printerGeometry.js'

// What the POS-80 driver on the dev till reports (hundredths of an inch).
const POS80 = { printer: 'POS-80', paper: 'ZPrinter Paper(80 x 3276mm)', paperWidth: 283, paperHeight: 12897, printableX: 0, printableWidth: 283, landscape: false }

test('the driver’s answer is read in millimetres; anything that is not a receipt printer is ignored', () => {
  assert.deepEqual(parseGeometry(JSON.stringify(POS80)), { printer: 'POS-80', paper: 'ZPrinter Paper(80 x 3276mm)', paperWidthMm: 71.9, printableWidthMm: 71.9, printableLeftMm: 0 })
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
  // receipt's width, so a printer set to 58 mm (narrower than its driver says) prints it whole.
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
})
