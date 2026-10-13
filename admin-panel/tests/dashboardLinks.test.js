import test from 'node:test'
import assert from 'node:assert/strict'
import { dashboardDates, dashboardHref } from '../src/utils/dashboardLinks.js'

test('today links use the salon date across the UTC midnight boundary', () => {
  assert.deepEqual(dashboardDates('today', new Date('2026-10-12T20:00:00Z')), { date_from: '2026-10-13', date_to: '2026-10-13' })
})

test('month and year links include the full reporting period, including leap day', () => {
  assert.deepEqual(dashboardDates('month', new Date('2028-02-15T00:00:00Z')), { date_from: '2028-02-01', date_to: '2028-02-29' })
  assert.deepEqual(dashboardDates('year', new Date('2026-10-13T00:00:00Z')), { date_from: '2026-01-01', date_to: '2026-12-31' })
  assert.equal(dashboardHref('/finance', { tab: 'payments', status: 'completed', ...dashboardDates() }), '/finance?tab=payments&status=completed')
})
