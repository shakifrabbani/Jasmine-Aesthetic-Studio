import { execFile } from 'node:child_process'

/*
 * How wide a printer really prints, from its Windows driver (System.Drawing's
 * PrinterSettings: the default paper, its printable area and the driver's own
 * paper sizes). Thermal drivers
 * differ — an 80 mm printer set up for 58 mm paper prints only 48 mm — and a
 * receipt laid out wider than the driver prints loses both its edges.
 *
 * Read through PowerShell (no native module); the printer's name is passed in
 * the environment, never in the script text. Cached per printer; null when it
 * can't be read (not Windows, no such printer), and the till's own roll
 * setting is used instead.
 */
const SCRIPT = [
  'Add-Type -AssemblyName System.Drawing',
  '$s = New-Object System.Drawing.Printing.PrinterSettings',
  'if ($env:POS_PRINTER_NAME) { $s.PrinterName = $env:POS_PRINTER_NAME }',
  "if (-not $s.IsValid) { '{}'; exit }",
  '$p = $s.DefaultPageSettings',
  '[pscustomobject]@{ printer = $s.PrinterName; paper = $p.PaperSize.PaperName; paperWidth = $p.PaperSize.Width; paperHeight = $p.PaperSize.Height; printableX = $p.PrintableArea.X; printableWidth = $p.PrintableArea.Width; landscape = $p.Landscape; papers = (@($s.PaperSizes | ForEach-Object { "$($_.Width)x$($_.Height)" }) -join ",") } | ConvertTo-Json -Compress',
].join('; ')

const HUNDREDTHS_INCH_MM = 0.254

/** "283x826,283x1169" (hundredths of an inch) → portrait paper sizes in microns. */
function parsePapers(list) {
  return String(list ?? '')
    .split(',')
    .map((size) => size.split('x').map((v) => Math.round(Number(v) * HUNDREDTHS_INCH_MM * 1000)))
    .filter(([w, h]) => w >= 30_000 && w <= 120_000 && h > w && h <= 10_000_000)
    .map(([widthMicrons, heightMicrons]) => ({ widthMicrons, heightMicrons }))
}

/** The driver's answer (hundredths of an inch) as millimetres, or null if it makes no sense for a receipt printer. */
export function parseGeometry(json) {
  let raw
  try {
    raw = typeof json === 'string' ? JSON.parse(json || '{}') : json
  } catch {
    return null
  }
  if (!raw || raw.landscape) return null
  const mm = (v) => Math.round(Number(v) * HUNDREDTHS_INCH_MM * 10) / 10
  const paperWidthMm = mm(raw.paperWidth)
  const printableWidthMm = mm(raw.printableWidth)
  const printableLeftMm = Math.max(0, mm(raw.printableX) || 0)
  // A receipt printer prints between ~40 mm and ~110 mm wide.
  if (!(printableWidthMm >= 40 && printableWidthMm <= 110) || !(paperWidthMm >= printableWidthMm - 0.5 && paperWidthMm <= 120)) return null
  return { printer: String(raw.printer ?? ''), paper: String(raw.paper ?? ''), paperWidthMm, printableWidthMm, printableLeftMm, papers: parsePapers(raw.papers) }
}

const cache = new Map()

export function probePrinter(name) {
  if (process.platform !== 'win32') return Promise.resolve(null)
  const key = name || ''
  if (!cache.has(key)) {
    cache.set(
      key,
      new Promise((resolve) => {
        execFile(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', SCRIPT],
          { env: { ...process.env, POS_PRINTER_NAME: key }, timeout: 10_000, windowsHide: true },
          (error, stdout) => resolve(error ? null : parseGeometry(String(stdout).trim())),
        )
      }).then((geometry) => {
        if (!geometry) cache.delete(key) // try again next time (printer plugged in later)
        return geometry
      }),
    )
  }
  return cache.get(key)
}
