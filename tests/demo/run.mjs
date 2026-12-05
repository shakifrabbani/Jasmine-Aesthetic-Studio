// Runs the demo-data and functional walkthrough on the ISOLATED test API, then
// the integrity checks, then counts what is in the demo database, and writes
// the testing log: test-results/demo/TESTING-LOG.md (+ the raw JSON beside it).
// Start a fresh API first:  node tests/support/start-api.mjs
// then:                     node tests/demo/run.mjs
// (--log-only: count and rewrite the log for the data already there)
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, WORK } from '../support/config.mjs'
import { OUT } from './lib.mjs'

const run = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 })
  } catch (e) {
    return `${e.stdout ?? ''}${e.stderr ?? ''}`
  }
}
if (!process.argv.includes('--log-only')) for (const part of ['studio', 'clinic']) process.stdout.write(run('node', [join('tests', 'demo', `${part}.mjs`)]).split('\n').filter((l) => /^FAIL|steps/.test(l)).join('\n') + '\n')
const DB = join(WORK, 'e2e.sqlite')
process.stdout.write(run('php', [join('tests', 'demo', 'integrity.php'), DB, join(OUT, 'integrity.json')]).split('\n').filter((l) => /^FAIL|checks/.test(l)).join('\n') + '\n')

const COUNTS = {
  'Studio staff (DEMO)': "select count(*) from staff where email like 'demo.staff%'",
  'Studio services on the menu': "select count(*) from services where deleted_at is null and status = 'published'",
  'Studio customers (DEMO)': "select count(*) from customers where email like 'demo.client%'",
  'Studio bookings (DEMO: 20 appointments + the services sold at the till)': "select count(*) from bookings where notes = 'DEMO DATA'",
  'Studio POS invoices (DEMO clients)': "select count(*) from invoices i join customers c on c.id = i.customer_id where i.source = 'kiosk' and c.email like 'demo.client%'",
  'Studio invoices from completed appointments (DEMO)': "select count(*) from invoices i join customers c on c.id = i.customer_id where i.source = 'admin' and c.email like 'demo.client%'",
  'Studio products (DEMO)': "select count(*) from products where name like 'DEMO %'",
  'Studio expenses (DEMO)': "select count(*) from expenses where title like 'DEMO %'",
  'Studio attendance marks': 'select count(*) from staff_attendances',
  'Clinic doctors & staff (DEMO)': "select count(*) from clinic_staff where name like '%(DEMO)'",
  'Clinic patients (DEMO)': "select count(*) from clinic_patients where email like 'demo.patient%'",
  'Clinic appointments': 'select count(*) from clinic_appointments',
  'Clinic consultations': 'select count(*) from clinic_consultations',
  'Clinic treatments': 'select count(*) from clinic_treatments where deleted_at is null',
  'Clinic invoices': 'select count(*) from clinic_invoices',
  'Pharmacy items (DEMO)': "select count(*) from clinic_products where name like 'DEMO %'",
  'Pharmacy items with packs': "select count(distinct product_id) from clinic_product_units where deleted_at is null",
  'Suppliers (DEMO)': "select count(*) from clinic_suppliers where name like 'DEMO %'",
  'Purchase invoices': 'select count(*) from clinic_purchases',
  'Batches': 'select count(*) from clinic_batches',
  'Purchase returns': 'select count(*) from clinic_purchase_returns',
  'Returns from patients': 'select count(*) from clinic_sales_returns',
  'Prescribed medicines': 'select count(*) from clinic_prescription_items',
  'Dispensing lines (against a prescription)': 'select count(*) from clinic_invoice_items where prescription_item_id is not null',
}
const counts = Object.fromEntries(Object.entries(COUNTS).map(([k, sql]) => [k, Number(run('php', ['-r', `$p=new PDO('sqlite:${DB.replaceAll('\\', '/')}'); echo $p->query("${sql}")->fetchColumn();`]).trim())]))

const steps = ['studio', 'clinic'].flatMap((p) => JSON.parse(readFileSync(join(OUT, `${p}.json`), 'utf8')))
const integrity = JSON.parse(readFileSync(join(OUT, 'integrity.json'), 'utf8'))
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')
const lines = [
  '# Demo data & functional testing log',
  '',
  `Run on ${new Date().toISOString().replace('T', ' ').slice(0, 16)} UTC against the isolated test API (throwaway SQLite, \`tests/support/start-api.mjs\`). The live database was not used.`,
  '',
  `**Functional steps:** ${steps.length} — ${steps.filter((s) => s.status === 'PASS').length} PASS, ${steps.filter((s) => s.status === 'FAIL').length} FAIL.  `,
  `**Integrity checks:** ${integrity.length} — ${integrity.filter((s) => s.status === 'PASS').length} PASS, ${integrity.filter((s) => s.status === 'FAIL').length} FAIL.`,
  '',
  '## Demo data inserted (actual counts)',
  '',
  '| Record | Count |',
  '|---|---|',
  ...Object.entries(counts).map(([k, v]) => `| ${k} | ${v} |`),
  '',
  '## Functional steps',
  '',
  '| ID | Module | Feature | Steps | Expected | Actual | Status |',
  '|---|---|---|---|---|---|---|',
  ...steps.map((s) => `| ${s.id} | ${s.module} | ${cell(s.feature)} | ${cell(s.steps)} | ${cell(s.expected)} | ${cell(s.actual)} | ${s.status} |`),
  '',
  '## Database integrity',
  '',
  '| Module | Check | Rule | Rows checked | Problems | Status |',
  '|---|---|---|---|---|---|',
  ...integrity.map((c) => `| ${c.module} | ${cell(c.check)} | ${cell(c.rule)} | ${c.checked} | ${c.problems} | ${c.status} |`),
  '',
]
writeFileSync(join(OUT, 'TESTING-LOG.md'), lines.join('\n'))
console.log(counts)
console.log(`log: ${join(OUT, 'TESTING-LOG.md')}`)
