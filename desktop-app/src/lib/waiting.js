import { localDateIso } from './format.js'

/** Requests waiting from today on, but not on `date`, the day on screen (its own list shows those). */
export const waitingElsewhere = (rows, date) => rows.filter((row) => localDateIso(new Date(row.scheduled_at)) !== date)
