/** 'no_show' → 'No show'. */
export const words = (value) => (value ? String(value).replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : '—')
