import test from 'node:test'
import assert from 'node:assert/strict'
import { valuesFromService } from '../src/utils/serviceForm.js'

const item = {
  name: 'Gel Color (Single Shade)',
  slug: 'gel-color-single-shade',
  category: 'Gel Color & Designs',
  gender: null,
  description: null,
  price: 2500,
  discount_price: null,
  base_price: 2500,
  base_discount_price: null,
  duration_minutes: null,
  is_featured: false,
  status: 'published',
  meta_title: null,
  meta_description: null,
}

test('an item with no duration, gender or description opens with empty fields, not the text "null"', () => {
  const values = valuesFromService(item)

  assert.equal(values.duration_minutes, '')
  assert.equal(values.gender, '')
  assert.equal(values.description, '')
  assert.equal(values.discount_price, '')
  assert.equal(values.price, '2500')
  for (const [field, value] of Object.entries(values)) assert.notEqual(value, 'null', field)
})

test('a set duration and sale price are kept', () => {
  const values = valuesFromService({ ...item, duration_minutes: 45, discount_price: 2000, base_discount_price: 2000 })

  assert.equal(values.duration_minutes, '45')
  assert.equal(values.discount_price, '2000')
})

test('a salon item opened from a branch menu is edited at the salon price, not that branch’s', () => {
  // As listed for a branch that charges 3000 (on sale at 2800) for a 2500 item.
  const values = valuesFromService({ ...item, price: 3000, discount_price: 2800 })

  assert.equal(values.price, '2500')
  assert.equal(values.discount_price, '')
})
