import { createPortal } from 'react-dom'
import { paperWidthOf } from '../../lib/paper'
import { Receipt } from './Receipt'

/**
 * The copy of a receipt that goes to the printer: rendered straight under
 * <body>, outside the app, so it prints in normal page flow — a long bill
 * runs on instead of being cut off (a fixed-position copy only ever prints
 * its first page). The print CSS (styles/globals.css) hides everything else
 * and prints only the newest of these, sized to the till's paper.
 */
export function PrintableReceipt({ paperWidth, ...props }) {
  const width = paperWidthOf(paperWidth)

  return createPortal(
    <div className="print-root" data-paper={width}>
      <style>{`@media print { @page { size: ${width}mm auto; margin: 0; } }`}</style>
      <Receipt {...props} />
    </div>,
    document.body,
  )
}
