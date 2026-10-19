import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paperWidthOf, printableWidthOf, receiptPageSize } from '../src/lib/paper.js'
import { receiptPrintOptions } from '../electron/print.js'

test('a receipt is laid out at what the print head covers, not the roll width', () => {
  assert.equal(printableWidthOf(80), 72)
  assert.equal(printableWidthOf(58), 48)
  assert.equal(printableWidthOf(undefined), 72) // unset = the 80 mm roll
  assert.equal(printableWidthOf('57'), 72)
  assert.equal(paperWidthOf('58'), 58)
})

test('the page is exactly as long as the receipt, plus room for the cutter', () => {
  // 600 CSS px = 158.75 mm → 159 + 8 = 167 mm.
  assert.deepEqual(receiptPageSize(72, 600), { widthMicrons: 72_000, heightMicrons: 167_000 })
  // A tiny or unmeasured receipt still gets a sensible strip, never zero.
  assert.equal(receiptPageSize(72, 0).heightMicrons, 40_000)
  assert.equal(receiptPageSize(48, Number.NaN).heightMicrons, 40_000)
  // A runaway height is capped.
  assert.equal(receiptPageSize(72, 10_000_000).heightMicrons, 3_000_000)
})

test('the silent print spells out the page, no margins, black only', () => {
  const options = receiptPrintOptions({ widthMicrons: 72_000, heightMicrons: 167_000 }, 'POS-80')
  assert.deepEqual(options, {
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
