import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createQueryClient } from '../src/app/queryClient.js'
import { invalidateMoneyQueries, isMoneyQuery } from '../src/utils/moneyQueries.js'

// The real keys each screen caches under (hooks/use*.js).
const MONEY = [
  ['invoices', 'list', { page: 1 }],
  ['invoices', 'uuid-1', 'detail'],
  ['payments', 'list', { page: 1 }],
  ['appointments', 'scope', 'list', {}],
  ['customers', 'detail', 'uuid-1'],
  ['finance', 'stats'],
  ['kiosk', 'dashboard', 14, 'all'],
  ['dashboard', 'stats'],
  ['reports', 'payments', {}],
  ['branches', 'overview'],
]
const NOT_MONEY = [['branches', 'options'], ['branches', 'list', {}], ['staff', 'list', {}], ['services', 'list', {}], ['expenses', 'list', {}]]

test('voiding or paying a bill marks every screen that shows its figures stale', async () => {
  const client = createQueryClient()
  try {
    for (const queryKey of [...MONEY, ...NOT_MONEY]) client.setQueryData(queryKey, { cached: true })

    await invalidateMoneyQueries(client)

    for (const queryKey of MONEY) assert.equal(client.getQueryState(queryKey).isInvalidated, true, `${queryKey[0]}/${queryKey[1]} kept its old figures`)
    for (const queryKey of NOT_MONEY) assert.equal(client.getQueryState(queryKey).isInvalidated, false, `${queryKey.join('/')} was refetched for nothing`)
  } finally { client.clear() }
})

test('only the per-branch sales overview of the branch queries counts as money', () => {
  assert.equal(isMoneyQuery(['branches', 'overview']), true)
  assert.equal(isMoneyQuery(['branches', 'detail', 'uuid-1']), false)
})
