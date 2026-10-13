import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createQueryClient } from '../src/app/queryClient.js'

test('a stale persisted city filter does not narrow a new owner session', async () => {
  globalThis.localStorage = { getItem: () => 'old-city' }
  const { branchStorage } = await import('../src/services/branch/branchStorage.js')
  assert.equal(branchStorage.get(), null)
  branchStorage.set('city')
  assert.equal(branchStorage.get(), 'city')
  branchStorage.set(null)
  assert.equal(branchStorage.get(), null)
  delete globalThis.localStorage
})

test('staff, invoices and dashboard caches cannot carry into another branch/account', async () => {
  const main = createQueryClient()
  const city = createQueryClient()
  try {
    for (const resource of ['staff', 'invoices', 'dashboard']) {
      const queryKey = [resource, 'list']
      main.setQueryData(queryKey, ['main'])
      assert.equal(city.getQueryData(queryKey), undefined)
      assert.deepEqual(await city.fetchQuery({ queryKey, queryFn: async () => ['city'] }), ['city'])
      assert.deepEqual(main.getQueryData(queryKey), ['main'])
    }
  } finally { main.clear(); city.clear() }
})
