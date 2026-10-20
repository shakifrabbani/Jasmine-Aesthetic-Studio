/**
 * The options for a silent receipt print (webContents.print).
 *
 * Thermal printers need the page spelled out: given nothing, Chromium uses
 * the driver's default page (often "80 x 3276 mm", while the head prints
 * only 72 mm) and many POS drivers then print a short blank strip and cut.
 * The renderer measures the receipt and sends its page size in microns
 * (src/lib/paper.js receiptPageSize); anything out of range is ignored and
 * the printer's default is used, as before.
 *
 * When the driver has its own roll paper of that width (e.g. "80 x 297mm"),
 * the shortest one the receipt fits on is used instead of a made-up size:
 * the POS-80 driver treats any other page length as unknown paper and prints
 * only the middle 48 mm (both edges cut off). Thermal drivers stop at the
 * last printed line, so the longer page wastes no paper. With no paper that
 * wide (a 48 mm "58 mm roll" receipt on that driver, which prints any
 * made-up size blank), the narrowest wider one is used: the receipt keeps
 * its width at the page's left edge.
 *
 * @param {{widthMicrons?: number, heightMicrons?: number}|undefined} page
 * @param {string|null|undefined} printerName  the till's chosen printer (else the OS default)
 * @param {{widthMicrons: number, heightMicrons: number}[]} [papers]  the driver's own paper sizes
 */
export function receiptPrintOptions(page, printerName, papers = []) {
  const options = {
    silent: true,
    printBackground: true,
    color: false,
    margins: { marginType: 'none' },
  }
  if (printerName) options.deviceName = printerName

  const width = Math.round(Number(page?.widthMicrons))
  const height = Math.round(Number(page?.heightMicrons))
  if (width >= 30_000 && width <= 120_000 && height >= 30_000 && height <= 3_000_000) {
    const roll = driverPaperFor(width, height, papers)
    options.pageSize = roll ? { width: roll.widthMicrons, height: roll.heightMicrons } : { width, height }
  }

  return options
}

// Same width give or take 1.5 mm (drivers round to 1/100 inch); else the
// narrowest wider one. Long enough, shortest first.
const SAME_WIDTH_MICRONS = 1_500

export function driverPaperFor(width, height, papers) {
  const long = (Array.isArray(papers) ? papers : []).filter((p) => p.heightMicrons >= height)
  const shortest = (list) => list.sort((a, b) => a.widthMicrons - b.widthMicrons || a.heightMicrons - b.heightMicrons)[0] ?? null
  return (
    shortest(long.filter((p) => Math.abs(p.widthMicrons - width) <= SAME_WIDTH_MICRONS)) ??
    shortest(long.filter((p) => p.widthMicrons > width))
  )
}
