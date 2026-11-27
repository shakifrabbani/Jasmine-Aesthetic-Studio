/**
 * Categorical series colors for Recharts.
 *
 * Recharts needs literal color strings (it writes them into SVG fill/stroke
 * attributes), so these can't be Tailwind classes — but they must still track
 * the brand tokens in src/styles/globals.css (--color-primary etc.).
 *
 * Led by Jasmine Aesthetic Studio's burgundy, then the two colours that sit
 * beside it in the brand (champagne, rose) so the common 1-3 series charts
 * read as on-brand while staying easy to tell apart. The trailing four are
 * muted, still-harmonious hues for charts with more categories.
 */
export const CHART_COLORS = [
  '#7e0f1b', // jasmine crimson
  '#d2ac67', // lotus gold
  '#b26f76', // soft rose
  '#45080f', // deep garnet
  '#5b6b7a', // slate   — overflow, needs to stay distinguishable
  '#6b8f71', // sage    — overflow
  '#ebcfc9', // blush   — overflow
]

/** Axis lines, gridlines and tick labels — the warm rose-neutral grey ramp. */
export const CHART_GRID = '#eae4e7'
export const CHART_AXIS_TEXT = '#7a6f75'
/** Hover highlight behind a bar/column. */
export const CHART_CURSOR = '#fbf9fa'

/** Shared Recharts <Tooltip> chrome, so every chart's popover matches. */
export const CHART_TOOLTIP_STYLE = {
  borderRadius: 8,
  fontSize: 12,
  border: `1px solid ${CHART_GRID}`,
}
