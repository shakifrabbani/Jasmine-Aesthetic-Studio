/**
 * Categorical series colors for Recharts.
 *
 * Recharts needs literal color strings (it writes them into SVG fill/stroke
 * attributes), so these can't be Tailwind classes — but they must still track
 * the brand tokens in src/styles/globals.css (--color-primary etc.).
 *
 * The leading four are Jasmine Aesthetic Studio's pink family so the common 1-3
 * series charts read as on-brand; each is distinct enough in lightness to tell
 * apart. The trailing three are deliberately non-brand hues for charts with
 * more categories than the pink family can distinguish.
 */
export const CHART_COLORS = [
  '#e6007e', // brand pink
  '#7a1a52', // plum
  '#f472b6', // light pink
  '#b0005f', // deep pink
  '#3b82f6', // blue    — overflow, needs to stay distinguishable
  '#10b981', // green   — overflow
  '#f59e0b', // amber   — overflow
]

/** Axis lines, gridlines and tick labels — the rose-neutral grey ramp. */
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
