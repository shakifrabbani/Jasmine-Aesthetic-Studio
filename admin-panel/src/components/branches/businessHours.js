export const WEEK_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

/** Starting point when a branch switches to its own opening hours. */
export const DEFAULT_BRANCH_HOURS = Object.fromEntries(
  WEEK_DAYS.map((day) => [day, { open: '11:00', close: '21:00', closed: false }]),
)
