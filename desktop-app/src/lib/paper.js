/** Receipt paper widths a till can be set to (Till settings), in mm. 80 is the default roll. */
export const PAPER_WIDTHS = [
  { value: 80, label: '80 mm roll' },
  { value: 58, label: '58 mm roll' },
]

/** A stored preference as a supported width (anything else is the default 80). */
export const paperWidthOf = (value) => (PAPER_WIDTHS.some((option) => option.value === Number(value)) ? Number(value) : 80)

/**
 * What the print head actually covers: an 80 mm roll prints 72 mm, a 58 mm
 * roll 48 mm (the driver reports it as the printable area). A receipt laid
 * out wider than this loses its right-hand side.
 */
const PRINTABLE_MM = { 80: 72, 58: 48 }
export const printableWidthOf = (value) => PRINTABLE_MM[paperWidthOf(value)]

/** Room below the last line so the cutter never cuts through it. */
const CUTTER_MARGIN_MM = 8
const MIN_PAGE_MM = 40
const MAX_PAGE_MM = 3000

/**
 * The page the receipt is printed on, in microns (Electron's pageSize): the
 * print head's width, and exactly the receipt's own length plus the cutter
 * margin. Without it the driver gets its default page (e.g. "80 x 3276 mm")
 * or an invalid CSS size, and thermal drivers then print a blank strip.
 *
 * @param {number} widthMm   printable width (printableWidthOf)
 * @param {number} heightPx  the laid-out receipt's height in CSS pixels (96 per inch)
 */
export function receiptPageSize(widthMm, heightPx) {
  const heightMm = Math.min(MAX_PAGE_MM, Math.max(MIN_PAGE_MM, Math.ceil((Number(heightPx) || 0) * (25.4 / 96)) + CUTTER_MARGIN_MM))
  return { widthMicrons: Math.round(widthMm * 1000), heightMicrons: heightMm * 1000 }
}
