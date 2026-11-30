import { createPortal } from 'react-dom'
import { usePrintLayout } from '../../providers/PrinterContext'
import { Receipt } from './Receipt'

/**
 * The copy of a receipt that goes to the printer: rendered straight under
 * <body>, outside the app. It is laid out at the width the printer really
 * prints (PrinterContext: the driver's printable width, never more than the
 * roll setting allows), placed at the printable area's left edge. On screen
 * it sits off-screen so platform.print() can measure it and order a page of
 * exactly its length; in print it is the only thing on the page (print CSS
 * in styles/globals.css — the newest copy prints when there are two). It
 * uses only fonts installed in Windows: thermal printer drivers can't draw
 * downloaded web fonts.
 */
export function PrintableReceipt({ paperWidth, children, ...props }) {
  const layout = usePrintLayout(paperWidth)

  return createPortal(
    <div
      className="print-root"
      data-narrow={layout.widthMm < 60 ? 'true' : undefined}
      data-print-width={layout.widthMm}
      data-page-width={layout.pageWidthMm}
      style={{ width: `${layout.widthMm}mm`, marginLeft: `${layout.offsetMm}mm` }}
      aria-hidden="true"
    >
      {/* The clinic passes its own receipt; the studio's is the default. */}
      {children ?? <Receipt {...props} />}
    </div>,
    document.body,
  )
}
