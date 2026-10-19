import { createContext, useContext } from 'react'
import { printLayout } from '../lib/paper'

/**
 * The receipt layout for this till's printer (lib/paper.js printLayout):
 * provided by the till from its settings and the printer driver's reported
 * width. Outside a provider, the roll setting alone decides.
 */
export const PrinterContext = createContext(null)

/** @returns {{widthMm: number, pageWidthMm: number, offsetMm: number, fromPrinter: boolean, geometry: object|null}} */
export function usePrintLayout(fallbackSetting) {
  return useContext(PrinterContext) ?? { ...printLayout(fallbackSetting, null), geometry: null }
}
