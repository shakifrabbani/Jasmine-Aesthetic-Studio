import test from 'node:test'
import assert from 'node:assert/strict'
import { CLINIC_NAV, CLINIC_RESOURCES } from '../src/constants/clinic.js'

// The whole admin panel imports this module: a field list built from a value that doesn't exist yet when it
// loads (a const below its use) blanked every page. QA 2026-12-05 found exactly that.
test('the clinic constants load, with the medicine form in sections and the pharmacy pages listed', () => {
  const fields = CLINIC_RESOURCES.pharmacy.fields.map((f) => f.name)
  for (const name of ['name', 'generic_name', 'strength', 'dosage_form', 'base_unit', 'price', 'units', 'mrp', 'tax_percent', 'opening_stock', 'opening_batch_number', 'expires_on']) assert.ok(fields.includes(name), name)
  assert.ok(CLINIC_RESOURCES.pharmacy.fields.find((f) => f.name === 'dosage_form').options.length > 5)
  assert.equal(CLINIC_RESOURCES.suppliers.resource, 'suppliers')
  const links = CLINIC_NAV.flatMap((g) => g.items.map((i) => i.label))
  for (const label of ['Purchases', 'Suppliers', 'Pharmacy Reports']) assert.ok(links.includes(label), label)
})
