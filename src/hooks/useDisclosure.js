import { useCallback, useState } from 'react'

/**
 * Open/close boolean state with stable callbacks — shared by Modal,
 * Accordion, and any future popover-style component.
 * @example const { isOpen, open, close, toggle } = useDisclosure()
 */
export function useDisclosure(initialValue = false) {
  const [isOpen, setIsOpen] = useState(initialValue)

  const open = useCallback(() => setIsOpen(true), [])
  const close = useCallback(() => setIsOpen(false), [])
  const toggle = useCallback(() => setIsOpen((current) => !current), [])

  return { isOpen, open, close, toggle }
}
