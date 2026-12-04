import { test } from 'node:test'
import assert from 'node:assert/strict'
import { waitingElsewhere } from '../src/lib/waiting.js'
import { localDateIso } from '../src/lib/format.js'

test("requests on the day on screen are left to that day's list; every other day's are kept", () => {
  const at = (days, hour) => {
    const d = new Date()
    d.setDate(d.getDate() + days)
    d.setHours(hour, 30, 0, 0)
    return d.toISOString()
  }
  const rows = [{ uuid: 'today', scheduled_at: at(0, 15) }, { uuid: 'tomorrow', scheduled_at: at(1, 12) }, { uuid: 'next week', scheduled_at: at(7, 23) }]
  assert.deepEqual(waitingElsewhere(rows, localDateIso()).map((r) => r.uuid), ['tomorrow', 'next week'])
  // Looking at tomorrow, today's request is the one listed above.
  const tomorrow = localDateIso(new Date(Date.now() + 86400000))
  assert.deepEqual(waitingElsewhere(rows, tomorrow).map((r) => r.uuid), ['today', 'next week'])
})
