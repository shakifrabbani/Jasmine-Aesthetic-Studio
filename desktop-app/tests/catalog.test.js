import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MENU_CATEGORIES, categorySlug, menuCategories, startingPrice } from '../src/lib/catalog.js'

const service = (name, category, price = 1000) => ({ uuid: name, name, category, price, effective_price: price })

test('the salon categories come in menu order, each with its numbered photo', () => {
  // Fed alphabetically, the way the API returns the menu.
  const menu = [...MENU_CATEGORIES].sort().map((category) => service(`${category} item`, category))
  const categories = menuCategories(menu)

  assert.deepEqual(categories.map((c) => c.name), MENU_CATEGORIES)
  assert.deepEqual(categories.map((c) => c.photo), ['cat1', 'cat2', 'cat3', 'cat4', 'cat5', 'cat6', 'cat7', 'cat8', 'cat9', 'cat10'])
})

test('a category keeps its services, and one with nothing to sell is left out', () => {
  const categories = menuCategories([service('Classic', 'Eyelash Extensions'), service('Gel Extensions', 'Nail Extensions'), service('Volume', 'Eyelash Extensions')])

  assert.deepEqual(categories.map((c) => [c.name, c.services.map((s) => s.name)]), [
    ['Nail Extensions', ['Gel Extensions']],
    ['Eyelash Extensions', ['Classic', 'Volume']],
  ])
})

test('categories outside the salon list follow it alphabetically, with a photo named after them', () => {
  const categories = menuCategories([service('Spa Manicure', 'Manicures'), service('Mystery', null), service('Back Massage', 'Massage'), service('Bridal Look', 'Bridal Makeup')])

  assert.deepEqual(categories.map((c) => [c.name, c.photo]), [
    ['Massage', 'cat10'],
    ['Bridal Makeup', 'bridal-makeup'],
    ['Manicures', 'manicures'],
    ['Other', 'other'],
  ])
})

test('a category is recognised however its name is spaced, cased or punctuated', () => {
  assert.equal(categorySlug('Gel Color & Designs'), 'gel-color-and-designs')
  assert.equal(categorySlug(' gel color and designs '), 'gel-color-and-designs')
  assert.equal(menuCategories([service('1 Finger Art', 'Add Ons')])[0].photo, 'cat3')
})

test('the tile price is the cheapest thing in the category, at this branch’s prices', () => {
  assert.equal(startingPrice([service('Hybrid', 'Eyelash Extensions', 9000), { price: 5000, effective_price: 3000 }, service('Classic', 'Eyelash Extensions', 8000)]), 3000)
})
