import { test } from 'node:test'
import assert from 'node:assert/strict'
import { categorySlug, menuCategories, startingPrice } from '../src/lib/catalog.js'

const service = (name, category, price = 1000) => ({ uuid: name, name, category, price, effective_price: price })

// What GET /public/categories sends: the admin's published categories, in their menu order.
const adminCategories = [
  { name: 'Nail Extensions', image_url: 'https://salon.test/storage/categories/nails.webp' },
  { name: 'Add-Ons', image_url: null },
  { name: 'Massage', image_url: 'https://salon.test/storage/categories/massage.webp' },
]

test('the tiles follow the admin’s category order, with each category’s picture', () => {
  // Fed alphabetically, the way the API returns the menu.
  const categories = menuCategories([service('Back Massage', 'Massage'), service('Gel Extensions', 'Nail Extensions'), service('1 Finger Art', 'Add-Ons')], adminCategories)

  assert.deepEqual(
    categories.map((c) => [c.name, c.photo]),
    [
      ['Nail Extensions', 'https://salon.test/storage/categories/nails.webp'],
      ['Add-Ons', null],
      ['Massage', 'https://salon.test/storage/categories/massage.webp'],
    ],
  )
})

test('a category keeps its services, and one with nothing to sell is left out', () => {
  const categories = menuCategories([service('Classic', 'Massage'), service('Gel Extensions', 'Nail Extensions'), service('Volume', 'Massage')], adminCategories)

  assert.deepEqual(categories.map((c) => [c.name, c.services.map((s) => s.name)]), [
    ['Nail Extensions', ['Gel Extensions']],
    ['Massage', ['Classic', 'Volume']],
  ])
})

test('a service outside the list still gets a tile, after the rest — nothing sellable is hidden', () => {
  const categories = menuCategories([service('Mystery', null), service('Back Massage', 'Massage'), service('Bridal Look', 'Bridal Makeup')], adminCategories)

  assert.deepEqual(categories.map((c) => [c.name, c.photo]), [
    ['Massage', 'https://salon.test/storage/categories/massage.webp'],
    ['Bridal Makeup', null],
    ['Other', null],
  ])
})

test('without the category list (it failed to load) the till still sells, alphabetically', () => {
  assert.deepEqual(menuCategories([service('Back Massage', 'Massage'), service('Gel Extensions', 'Nail Extensions')]).map((c) => c.name), ['Massage', 'Nail Extensions'])
})

test('a category is recognised however its name is spaced, cased or punctuated', () => {
  assert.equal(categorySlug('Gel Color & Designs'), 'gel-color-and-designs')
  assert.equal(categorySlug(' gel color and designs '), 'gel-color-and-designs')
  assert.deepEqual(menuCategories([service('1 Finger Art', 'add ons')], adminCategories).map((c) => c.name), ['Add-Ons'])
})

test('the tile price is the cheapest thing in the category, at this branch’s prices', () => {
  assert.equal(startingPrice([service('Hybrid', 'Eyelash Extensions', 9000), { price: 5000, effective_price: 3000 }, service('Classic', 'Eyelash Extensions', 8000)]), 3000)
})
