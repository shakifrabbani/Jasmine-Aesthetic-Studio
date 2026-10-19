/**
 * Receipt width settings (Till settings). "Automatic" — the default — uses
 * the width the printer's own driver says it prints; 80 / 58 name the roll.
 */
export const PAPER_WIDTHS = [
  { value: 'auto', label: 'Automatic — as wide as the printer prints' },
  { value: 80, label: '80 mm roll' },
  { value: 58, label: '58 mm roll' },
]

/** A stored preference as a supported setting (anything unknown is Automatic). */
export const paperWidthOf = (value) => (value === 80 || value === 58 || value === '80' || value === '58' ? Number(value) : 'auto')

/**
 * What the print head covers on each roll: an 80 mm roll prints 72 mm, a
 * 58 mm roll 48 mm. A receipt laid out wider than the head loses its edges.
 */
const ROLL_PRINTABLE_MM = { 80: 72, 58: 48 }
export const printableWidthOf = (value) => ROLL_PRINTABLE_MM[paperWidthOf(value)] ?? 72

const half = (mm) => Math.floor(mm * 2) / 2

/**
 * How a receipt is laid out and on what page, from the till's setting and
 * what the printer's driver reports (electron/printerGeometry.js; null when
 * unknown):
 * - the receipt is never wider than the driver prints — a roll setting can
 *   only narrow it (an "80 mm" till on a driver set up for 58 mm paper prints
 *   48 mm, and a 72 mm receipt there loses ~12 mm on both sides);
 * - Automatic: the page is the driver's own paper width, the receipt placed
 *   at its printable area's left edge;
 * - a roll chosen in Till settings: the page is exactly the receipt's width.
 *   Some printers are set (in the printer itself) to print a narrower band
 *   than their driver reports — an "80 mm" driver on a printer set to 58 mm
 *   prints only a 48 mm strip of a 72 mm page — and a page as narrow as the
 *   receipt prints whole there.
 *
 * @returns {{widthMm: number, pageWidthMm: number, offsetMm: number, fromPrinter: boolean}}
 */
export function printLayout(setting, geometry) {
  const roll = ROLL_PRINTABLE_MM[paperWidthOf(setting)] ?? null
  if (geometry && geometry.printableWidthMm > 0) {
    const widthMm = half(roll ? Math.min(roll, geometry.printableWidthMm) : geometry.printableWidthMm)
    if (roll) return { widthMm, pageWidthMm: widthMm, offsetMm: 0, fromPrinter: true }
    return {
      widthMm,
      pageWidthMm: Math.max(geometry.paperWidthMm, widthMm + geometry.printableLeftMm),
      offsetMm: geometry.printableLeftMm,
      fromPrinter: true,
    }
  }
  const widthMm = roll ?? 72
  return { widthMm, pageWidthMm: widthMm, offsetMm: 0, fromPrinter: false }
}

/** Room below the last line so the cutter never cuts through it. */
const CUTTER_MARGIN_MM = 8
const MIN_PAGE_MM = 40
const MAX_PAGE_MM = 3000

/**
 * The page the receipt is printed on, in microns (Electron's pageSize): the
 * page width, and exactly the receipt's own length plus the cutter margin.
 *
 * @param {number} widthMm   page width (printLayout().pageWidthMm)
 * @param {number} heightPx  the laid-out receipt's height in CSS pixels (96 per inch)
 */
export function receiptPageSize(widthMm, heightPx) {
  const heightMm = Math.min(MAX_PAGE_MM, Math.max(MIN_PAGE_MM, Math.ceil((Number(heightPx) || 0) * (25.4 / 96)) + CUTTER_MARGIN_MM))
  return { widthMicrons: Math.round(widthMm * 1000), heightMicrons: heightMm * 1000 }
}
