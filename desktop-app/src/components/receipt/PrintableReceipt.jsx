import { createPortal } from 'react-dom'
import { paperWidthOf, printableWidthOf } from '../../lib/paper'
import { Receipt } from './Receipt'

/**
 * The copy of a receipt that goes to the printer: rendered straight under
 * <body>, outside the app. On screen it is laid out off-screen at the print
 * head's width, so platform.print() can measure how long the receipt is
 * and order a page of exactly that length; in print it is the only thing
 * on the page (see the print CSS in styles/globals.css — the newest copy
 * prints when there are two). It uses only fonts installed in Windows:
 * thermal printer drivers can't draw downloaded web fonts.
 */
export function PrintableReceipt({ paperWidth, ...props }) {
  const paper = paperWidthOf(paperWidth)
  const width = printableWidthOf(paper)

  return createPortal(
    <div className="print-root" data-paper={paper} data-print-width={width} style={{ width: `${width}mm` }} aria-hidden="true">
      <Receipt {...props} />
    </div>,
    document.body,
  )
}
