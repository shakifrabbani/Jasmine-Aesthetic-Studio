// Shared settings of the end-to-end and integration tests.
//
// Everything runs against a throwaway SQLite database built fresh for each
// run under test-results/.e2e/ — never the live database. The passwords below
// belong to accounts that exist only in that throwaway database.
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const WORK = join(ROOT, 'test-results', '.e2e')

const host = '127.0.0.1'
export const PORTS = { api: 4320, storage: 4321, site: 4310, admin: 4311, pos: 4312 }
export const URLS = {
  api: `http://${host}:${PORTS.api}/api/v1`,
  storage: `http://${host}:${PORTS.storage}`,
  site: `http://${host}:${PORTS.site}`,
  admin: `http://${host}:${PORTS.admin}/admin-panel`,
  pos: `http://${host}:${PORTS.pos}`,
}

/** Test-only accounts, created by tests/support/seed-e2e.php in the throwaway database. */
export const PASSWORD = 'E2e-Pass-2026!'
export const USERS = {
  owner: 'e2e.owner@example.test', // Super Admin: both businesses
  branchAdmin: 'main@e2e.example.test', // Branch Admin of the first studio branch
  otherBranchAdmin: 'city@e2e.example.test', // Branch Admin of the second branch
  till: 'main.pos@e2e.example.test', // studio POS login of the first branch
  clinicAdmin: 'clinic.admin@example.test',
  receptionist: 'clinic.reception@example.test',
  doctor: 'clinic.doctor@example.test',
  pharmacist: 'clinic.pharmacy@example.test',
  counter: 'clinic.counter@example.test', // POS login allowed the clinic tab
}

/** The screen sizes every public page is checked at. */
export const VIEWPORTS = [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [375, 812],
]
