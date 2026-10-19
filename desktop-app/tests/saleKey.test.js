import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSaleKeys } from '../src/lib/saleKey.js'

const counter = () => {
  let n = 0
  return () => `key-${(n += 1)}`
}

test('retrying the same bill keeps its key, so the server can return the bill it already issued', () => {
  const keys = createSaleKeys(counter())
  const bill = { service_uuids: ['gel'], coupon_code: 'WELCOME10' }

  assert.equal(keys.for(bill), 'key-1')
  assert.equal(keys.for({ ...bill }), 'key-1')
})

test('a changed bill is a different sale', () => {
  const keys = createSaleKeys(counter())

  assert.equal(keys.for({ service_uuids: ['gel'] }), 'key-1')
  assert.equal(keys.for({ service_uuids: ['gel', 'pedicure'] }), 'key-2')
})

test('the next customer buying the very same thing is a new sale', () => {
  const keys = createSaleKeys(counter())
  const bill = { service_uuids: ['gel'] }

  assert.equal(keys.for(bill), 'key-1')
  keys.reset()
  assert.equal(keys.for(bill), 'key-2')
})

test('real keys are uuids the API accepts, and differ per sale', () => {
  const keys = createSaleKeys()
  const first = keys.for({ a: 1 })
  keys.reset()

  assert.match(first, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.notEqual(keys.for({ a: 1 }), first)
})
