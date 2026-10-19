/** Receipt paper widths a till can be set to (Till settings), in mm. 80 is the default roll. */
export const PAPER_WIDTHS = [
  { value: 80, label: '80 mm roll' },
  { value: 58, label: '58 mm roll' },
]

/** A stored preference as a supported width (anything else is the default 80). */
export const paperWidthOf = (value) => (PAPER_WIDTHS.some((option) => option.value === Number(value)) ? Number(value) : 80)
