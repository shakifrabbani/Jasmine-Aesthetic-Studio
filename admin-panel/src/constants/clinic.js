import {
  Award, BarChart3, Clapperboard, Bell, Boxes, FolderTree, CalendarClock, ClipboardList, FileText, Gift, Home, Images, Package, Pill, Receipt, RotateCcw,
  ScanFace, ScrollText, Settings, ShieldCheck, ShoppingCart, Sparkles, Stethoscope, Syringe, UserCog, Users, Wallet, Truck, Factory,
} from 'lucide-react'

export const CLINIC_HOME = '/clinic'
export const clinicPath = (page) => `${CLINIC_HOME}/${page}`

/** The clinic's menu, as in its design. Each entry shows only to accounts with its module. */
export const CLINIC_NAV = [
  { title: null, items: [{ label: 'Dashboard', href: CLINIC_HOME, icon: Home, module: 'dashboard', end: true }] },
  {
    title: 'Clinic',
    items: [
      { label: 'Patients', href: clinicPath('patients'), icon: Users, module: 'patients' },
      { label: 'Appointments', href: clinicPath('appointments'), icon: CalendarClock, module: 'appointments' },
      { label: 'Consultations', href: clinicPath('consultations'), icon: Stethoscope, module: 'consultations' },
      { label: 'Skin Assessment', href: clinicPath('assessments'), icon: ScanFace, module: 'assessments' },
      { label: 'Treatment Sessions', href: clinicPath('sessions'), icon: Syringe, module: 'sessions' },
      { label: 'Before & After Gallery', href: clinicPath('gallery'), icon: Images, module: 'photos' },
      { label: 'Follow-ups', href: clinicPath('follow-ups'), icon: RotateCcw, module: 'follow-ups' },
    ],
  },
  {
    title: 'Commerce',
    items: [
      { label: 'Treatments', href: clinicPath('treatments'), icon: Sparkles, module: 'treatments' },
      { label: 'Treatment Categories', href: clinicPath('categories'), icon: FolderTree, module: 'treatments' },
      { label: 'Packages', href: clinicPath('packages'), icon: Gift, module: 'packages' },
      { label: 'Patient Packages', href: clinicPath('patient-packages'), icon: ClipboardList, module: 'packages' },
      { label: 'Products', href: clinicPath('products'), icon: Package, module: 'products' },
      { label: 'Pharmacy', href: clinicPath('pharmacy'), icon: Pill, module: 'products' },
      { label: 'Inventory', href: clinicPath('inventory'), icon: Boxes, module: 'products' },
      { label: 'Purchases', href: clinicPath('purchases'), icon: Truck, module: 'products' },
      { label: 'Suppliers', href: clinicPath('suppliers'), icon: Factory, module: 'products' },
      { label: 'Pharmacy Reports', href: clinicPath('pharmacy-reports'), icon: ClipboardList, module: 'products' },
      { label: 'POS / Billing', href: clinicPath('billing'), icon: ShoppingCart, module: 'billing', ability: 'manage' },
      { label: 'Invoices', href: clinicPath('invoices'), icon: FileText, module: 'billing' },
      { label: 'Payments', href: clinicPath('payments'), icon: Wallet, module: 'billing' },
    ],
  },
  {
    title: 'Management',
    items: [
      { label: 'Staff', href: clinicPath('staff'), icon: UserCog, module: 'staff' },
      { label: 'Certificates', href: clinicPath('certificates'), icon: Award, module: 'staff' },
      { label: 'Website Gallery', href: clinicPath('website-gallery'), icon: Clapperboard, module: 'website' },
      { label: 'YouTube Shorts', href: clinicPath('youtube-shorts'), icon: Clapperboard, module: 'website' },
      { label: 'Expenses', href: clinicPath('expenses'), icon: Receipt, module: 'expenses' },
      { label: 'Reports', href: clinicPath('reports'), icon: BarChart3, module: 'reports' },
      { label: 'Notifications', href: clinicPath('notifications'), icon: Bell, module: 'notifications' },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Users & Permissions', href: clinicPath('users'), icon: ShieldCheck, module: 'users' },
      { label: 'Clinic Settings', href: clinicPath('settings'), icon: Settings, module: 'settings' },
      { label: 'Audit Logs', href: clinicPath('audit'), icon: ScrollText, module: 'audit' },
    ],
  },
]

const options = (pairs) => Object.entries(pairs).map(([value, label]) => ({ value, label }))

export const PAYMENT_METHODS = options({ cash: 'Cash', card: 'Card', bank_transfer: 'Bank transfer', online: 'Online' })
const ACTIVE = options({ active: 'Active', inactive: 'Inactive' })
const APPOINTMENT_STATUS = options({ pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No show', rescheduled: 'Rescheduled' })
const APPOINTMENT_TYPE = options({ consultation: 'Consultation', treatment: 'Treatment', follow_up: 'Follow-up' })
const SCORES = ['hydration', 'oiliness', 'acne', 'pigmentation', 'wrinkles', 'sensitivity']

/** Badge colour for every status word used in the clinic. */
export const STATUS_VARIANT = {
  active: 'success', completed: 'success', confirmed: 'primary', paid: 'success', done: 'success', pending: 'warning', scheduled: 'warning',
  open: 'warning', partial: 'warning', unpaid: 'danger', cancelled: 'danger', void: 'danger', missed: 'danger', no_show: 'danger',
  rescheduled: 'default', inactive: 'default', refund: 'danger', payment: 'success', before: 'default', after: 'primary',
}

const now = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const today = () => now().slice(0, 10)

const patientField = { name: 'patient_uuid', label: 'Patient', type: 'patient', required: true, from: 'patient' }
const staffField = { name: 'staff_uuid', label: 'Doctor / staff', type: 'lookup', resource: 'staff', from: 'staff' }
const treatmentField = (required = false) => ({ name: 'treatment_uuid', label: 'Treatment', type: 'lookup', resource: 'treatments', from: 'treatment', required })

/**
 * Every record type: its list columns, filters and form. ResourcePage draws
 * them; the API (the model of the same name) is what validates and enforces.
 * column.as: text | money | date | datetime | status | ref | bool | stock
 */
export const CLINIC_RESOURCES = {
  patients: {
    title: 'Patients', singular: 'patient', resource: 'patients', module: 'patients', search: 'Search name, phone or file number…', linkTo: (r) => clinicPath(`patients/${r.uuid}`),
    columns: [
      { key: 'name', label: 'Patient', sub: 'mrn' }, { key: 'phone', label: 'Phone' }, { key: 'gender', label: 'Gender', as: 'words' },
      { key: 'city', label: 'City' }, { key: 'created_at', label: 'Registered', as: 'date' }, { key: 'status', label: 'Status', as: 'status' },
    ],
    filters: [{ key: 'status', label: 'All patients', options: ACTIVE }],
    fields: [
      { name: 'name', label: 'Full name', required: true }, { name: 'phone', label: 'Phone', required: true, placeholder: '03xx xxxxxxx' },
      { name: 'email', label: 'Email', type: 'email' }, { name: 'gender', label: 'Gender', type: 'select', options: options({ female: 'Female', male: 'Male', other: 'Other' }) },
      { name: 'date_of_birth', label: 'Date of birth', type: 'date' }, { name: 'city', label: 'City' }, { name: 'address', label: 'Address', wide: true },
      { name: 'allergies', label: 'Allergies', type: 'textarea', wide: true },
      { name: 'skin_type', label: 'Skin type', type: 'select', options: options({ normal: 'Normal', dry: 'Dry', oily: 'Oily', combination: 'Combination', sensitive: 'Sensitive' }), clinical: true },
      { name: 'status', label: 'Status', type: 'select', options: ACTIVE, initial: 'active', required: true },
      { name: 'medical_history', label: 'Medical history', type: 'textarea', wide: true, clinical: true }, { name: 'notes', label: 'Clinical notes', type: 'textarea', wide: true, clinical: true },
    ],
  },
  appointments: {
    title: 'Appointments', singular: 'appointment', resource: 'appointments', module: 'appointments', search: 'Search patient…', dates: true,
    columns: [
      { key: 'patient', label: 'Patient', as: 'ref', sub: 'phone' }, { key: 'scheduled_at', label: 'When', as: 'datetime' }, { key: 'type', label: 'Type', as: 'words' },
      { key: 'treatment', label: 'Treatment', as: 'ref' }, { key: 'staff', label: 'Doctor', as: 'ref' }, { key: 'source', label: 'Source', as: 'words' }, { key: 'status', label: 'Status', as: 'status' },
    ],
    filters: [{ key: 'status', label: 'All statuses', options: APPOINTMENT_STATUS }, { key: 'type', label: 'All types', options: APPOINTMENT_TYPE }],
    fields: [
      patientField, { name: 'type', label: 'Type', type: 'select', options: APPOINTMENT_TYPE, initial: 'consultation', required: true }, treatmentField(), staffField,
      { name: 'scheduled_at', label: 'Date & time', type: 'datetime', required: true, initial: now }, { name: 'duration_minutes', label: 'Minutes', type: 'number', initial: 30 },
      { name: 'status', label: 'Status', type: 'select', options: APPOINTMENT_STATUS, initial: 'confirmed', required: true }, { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
  consultations: {
    title: 'Consultations', singular: 'consultation', resource: 'consultations', module: 'consultations', search: 'Search patient, complaint or diagnosis…', dates: true,
    columns: [
      { key: 'patient', label: 'Patient', as: 'ref', sub: 'mrn' }, { key: 'consulted_at', label: 'Date', as: 'datetime' }, { key: 'staff', label: 'Doctor', as: 'ref' },
      { key: 'complaint', label: 'Complaint' }, { key: 'diagnosis', label: 'Diagnosis' }, { key: 'medicines', label: 'Medicines', as: 'medicines' }, { key: 'status', label: 'Status', as: 'status' },
    ],
    filters: [{ key: 'status', label: 'All statuses', options: options({ open: 'Open', completed: 'Completed' }) }],
    fields: [
      patientField, staffField, { name: 'consulted_at', label: 'Date & time', type: 'datetime', required: true, initial: now },
      { name: 'status', label: 'Status', type: 'select', options: options({ open: 'Open', completed: 'Completed' }), initial: 'open', required: true },
      { name: 'complaint', label: 'Presenting complaint', type: 'textarea', wide: true, required: true }, { name: 'findings', label: 'Examination findings', type: 'textarea', wide: true },
      { name: 'diagnosis', label: 'Diagnosis', type: 'textarea', wide: true }, { name: 'plan', label: 'Treatment plan', type: 'textarea', wide: true },
      // Medicines picked from the pharmacy reach the POS counter to be given; the note is for anything else.
      { name: 'medicines', label: 'Medicines', type: 'medicines', wide: true },
      { name: 'prescription', label: 'Prescription notes', type: 'textarea', wide: true },
    ],
  },
  assessments: {
    title: 'Skin Assessment', singular: 'skin assessment', resource: 'assessments', module: 'assessments', search: 'Search patient or concern…', dates: true,
    columns: [
      { key: 'patient', label: 'Patient', as: 'ref', sub: 'mrn' }, { key: 'assessed_at', label: 'Date', as: 'datetime' }, { key: 'skin_type', label: 'Skin type', as: 'words' },
      { key: 'fitzpatrick', label: 'Fitzpatrick' }, { key: 'hydration', label: 'Hydration', as: 'score' }, { key: 'acne', label: 'Acne', as: 'score' }, { key: 'pigmentation', label: 'Pigment', as: 'score' }, { key: 'concerns', label: 'Concerns' },
    ],
    filters: [{ key: 'skin_type', label: 'All skin types', options: options({ normal: 'Normal', dry: 'Dry', oily: 'Oily', combination: 'Combination', sensitive: 'Sensitive' }) }],
    fields: [
      patientField, staffField, { name: 'assessed_at', label: 'Date & time', type: 'datetime', required: true, initial: now },
      { name: 'skin_type', label: 'Skin type', type: 'select', options: options({ normal: 'Normal', dry: 'Dry', oily: 'Oily', combination: 'Combination', sensitive: 'Sensitive' }) },
      { name: 'fitzpatrick', label: 'Fitzpatrick type', type: 'select', options: ['I', 'II', 'III', 'IV', 'V', 'VI'].map((v) => ({ value: v, label: v })) },
      ...SCORES.map((s) => ({ name: s, label: `${s[0].toUpperCase()}${s.slice(1)} (0–10)`, type: 'score' })),
      { name: 'concerns', label: 'Concerns', type: 'textarea', wide: true }, { name: 'recommendations', label: 'Recommendations', type: 'textarea', wide: true },
    ],
  },
  sessions: {
    title: 'Treatment Sessions', singular: 'treatment session', resource: 'sessions', module: 'sessions', search: 'Search patient or area…', dates: true,
    columns: [
      { key: 'patient', label: 'Patient', as: 'ref', sub: 'mrn' }, { key: 'treatment', label: 'Treatment', as: 'ref' }, { key: 'performed_at', label: 'When', as: 'datetime' },
      { key: 'staff', label: 'Done by', as: 'ref' }, { key: 'area', label: 'Area' }, { key: 'patient_package', label: 'Package', as: 'ref' }, { key: 'status', label: 'Status', as: 'status' },
    ],
    filters: [{ key: 'status', label: 'All statuses', options: options({ scheduled: 'Scheduled', completed: 'Completed', cancelled: 'Cancelled' }) }],
    fields: [
      patientField, treatmentField(true), { name: 'patient_package_uuid', label: 'Use a package', type: 'lookup', resource: 'patient-packages', from: 'patient_package', dependsOn: 'patient_uuid' }, staffField,
      { name: 'performed_at', label: 'Date & time', type: 'datetime', required: true, initial: now },
      { name: 'status', label: 'Status', type: 'select', options: options({ scheduled: 'Scheduled', completed: 'Completed', cancelled: 'Cancelled' }), initial: 'completed', required: true },
      { name: 'area', label: 'Area treated' }, { name: 'device_settings', label: 'Device / settings' }, { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
  'follow-ups': {
    title: 'Follow-ups', singular: 'follow-up', resource: 'follow-ups', module: 'follow-ups', search: 'Search patient or reason…', dates: true,
    columns: [
      { key: 'patient', label: 'Patient', as: 'ref', sub: 'phone' }, { key: 'due_on', label: 'Due', as: 'due' }, { key: 'reason', label: 'Reason' }, { key: 'staff', label: 'Doctor', as: 'ref' }, { key: 'status', label: 'Status', as: 'status' },
    ],
    filters: [{ key: 'status', label: 'All statuses', options: options({ pending: 'Pending', done: 'Done', missed: 'Missed' }) }],
    fields: [
      patientField, staffField, { name: 'due_on', label: 'Due date', type: 'date', required: true, initial: today },
      { name: 'status', label: 'Status', type: 'select', options: options({ pending: 'Pending', done: 'Done', missed: 'Missed' }), initial: 'pending', required: true },
      { name: 'reason', label: 'Reason', required: true, wide: true }, { name: 'outcome', label: 'Outcome', type: 'textarea', wide: true },
    ],
  },
  treatments: {
    title: 'Treatments', singular: 'treatment', resource: 'treatments', module: 'treatments', search: 'Search treatment or category…',
    columns: [
      { key: 'name', label: 'Treatment', image: 'image_url', sub: 'category' }, { key: 'price', label: 'Price', as: 'pricing' }, { key: 'duration_minutes', label: 'Minutes' },
      { key: 'show_on_website', label: 'Website', as: 'bool' }, { key: 'status', label: 'Status', as: 'status' },
    ],
    filters: [{ key: 'status', label: 'All statuses', options: ACTIVE }, { key: 'category', label: 'All categories', lookup: 'categories' }],
    fields: [
      { name: 'name', label: 'Name', required: true }, { name: 'category_uuid', label: 'Category', type: 'lookup', resource: 'categories', from: 'menu_category' },
      { name: 'pricing', label: 'Price', type: 'pricing', wide: true },
      { name: 'duration_minutes', label: 'Minutes', type: 'number', required: true, initial: 30 }, { name: 'status', label: 'Status', type: 'select', options: ACTIVE, initial: 'active', required: true },
      { name: 'display_order', label: 'Order on website', type: 'number', initial: 0 }, { name: 'show_on_website', label: 'Show on the website', type: 'checkbox', initial: true },
      { name: 'is_featured', label: 'Featured on the website', type: 'checkbox', initial: false },
      { name: 'description', label: 'Description', type: 'textarea', wide: true }, { name: 'image', label: 'Photo', type: 'image', wide: true, from: 'image_url' },
    ],
  },
  categories: {
    title: 'Treatment Categories', singular: 'category', resource: 'categories', module: 'treatments', search: 'Search category…',
    columns: [{ key: 'name', label: 'Category', sub: 'description' }, { key: 'display_order', label: 'Order' }, { key: 'status', label: 'Status', as: 'status' }],
    filters: [{ key: 'status', label: 'All statuses', options: ACTIVE }],
    fields: [
      { name: 'name', label: 'Name', required: true }, { name: 'status', label: 'Status', type: 'select', options: ACTIVE, initial: 'active', required: true },
      { name: 'display_order', label: 'Order on website', type: 'number', initial: 0 },
      { name: 'description', label: 'Description', type: 'textarea', wide: true },
      // Shown on the category's tile at the POS till; square pictures fit it best.
      { name: 'image', label: 'Photo (POS tile, square)', type: 'image', wide: true, from: 'image_url' },
    ],
  },
  packages: {
    title: 'Packages', singular: 'package', resource: 'packages', module: 'packages', search: 'Search package…',
    columns: [
      { key: 'name', label: 'Package' }, { key: 'treatment', label: 'Treatment', as: 'ref' }, { key: 'sessions_count', label: 'Sessions' }, { key: 'validity_days', label: 'Valid (days)' },
      { key: 'price', label: 'Price', as: 'money' }, { key: 'status', label: 'Status', as: 'status' },
    ],
    filters: [{ key: 'status', label: 'All statuses', options: ACTIVE }],
    fields: [
      { name: 'name', label: 'Name', required: true }, treatmentField(), { name: 'sessions_count', label: 'Sessions', type: 'number', required: true, initial: 6 },
      { name: 'validity_days', label: 'Valid for (days)', type: 'number', required: true, initial: 180 }, { name: 'price', label: 'Price (PKR)', type: 'money', required: true, initial: 0 },
      { name: 'status', label: 'Status', type: 'select', options: ACTIVE, initial: 'active', required: true }, { name: 'show_on_website', label: 'Show on the website', type: 'checkbox', initial: true },
      { name: 'description', label: 'Description', type: 'textarea', wide: true },
    ],
  },
  'patient-packages': {
    title: 'Patient Packages', singular: 'patient package', resource: 'patient-packages', module: 'packages', search: 'Search patient or package…', noCreate: true, dates: true,
    hint: 'Packages patients have bought. Sell one from POS / Billing.',
    columns: [
      { key: 'patient', label: 'Patient', as: 'ref', sub: 'mrn' }, { key: 'name', label: 'Package' }, { key: 'sessions_left', label: 'Sessions left', as: 'left' }, { key: 'purchased_on', label: 'Bought', as: 'date' },
      { key: 'expires_on', label: 'Expires', as: 'expiry' }, { key: 'status', label: 'Status', as: 'status' },
    ],
    filters: [{ key: 'status', label: 'All statuses', options: options({ active: 'Active', completed: 'Completed', cancelled: 'Cancelled' }) }],
    fields: [{ name: 'expires_on', label: 'Expires on', type: 'date' }, { name: 'status', label: 'Status', type: 'select', required: true, options: options({ active: 'Active', completed: 'Completed', cancelled: 'Cancelled' }) }],
  },
  products: {
    title: 'Products', singular: 'product', resource: 'products', module: 'products', search: 'Search name or code…', fixed: { type: 'product' }, stock: true,
    columns: [{ key: 'name', label: 'Product', sub: 'sku' }, { key: 'category', label: 'Category' }, { key: 'price', label: 'Price', as: 'money' }, { key: 'stock_quantity', label: 'Stock', as: 'stock' }, { key: 'expires_on', label: 'Expiry', as: 'expiry' }, { key: 'status', label: 'Status', as: 'status' }],
    filters: [{ key: 'status', label: 'All statuses', options: ACTIVE }],
    fields: productFields('product'),
  },
  pharmacy: {
    title: 'Pharmacy', singular: 'medicine', resource: 'products', module: 'products', search: 'Search medicine or code…', fixed: { type: 'pharmacy' }, stock: true,
    columns: [{ key: 'name', label: 'Medicine', sub: 'generic_name', as: 'medicine' }, { key: 'category', label: 'Category' }, { key: 'price', label: 'Price', as: 'unitprice' }, { key: 'units', label: 'Packs', as: 'packs' }, { key: 'stock_quantity', label: 'Stock', as: 'stock' }, { key: 'expires_on', label: 'Next expiry', as: 'expiry' }, { key: 'requires_prescription', label: 'Prescription', as: 'bool' }, { key: 'status', label: 'Status', as: 'status' }],
    filters: [{ key: 'status', label: 'All statuses', options: ACTIVE }],
    fields: productFields('pharmacy'),
  },
  suppliers: {
    title: 'Suppliers', singular: 'supplier', resource: 'suppliers', module: 'products', search: 'Search name, contact or phone…',
    columns: [{ key: 'name', label: 'Supplier', sub: 'contact_person' }, { key: 'phone', label: 'Phone' }, { key: 'balance', label: 'Owed', as: 'money' }, { key: 'status', label: 'Status', as: 'status' }],
    filters: [{ key: 'status', label: 'All statuses', options: ACTIVE }],
    fields: [
      { name: 'name', label: 'Name', required: true }, { name: 'contact_person', label: 'Contact person' }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email', type: 'email' },
      { name: 'address', label: 'Address', wide: true }, { name: 'opening_balance', label: 'Owed to them already (PKR)', type: 'money', initial: 0, createOnly: true },
      { name: 'status', label: 'Status', type: 'select', options: ACTIVE, initial: 'active', required: true }, { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
  inventory: {
    title: 'Inventory', singular: 'item', resource: 'products', module: 'products', search: 'Search name or code…', stock: true, noCreate: true, lowToggle: true,
    hint: 'Stock of every product and medicine. Add new items from Products or Pharmacy.',
    columns: [{ key: 'name', label: 'Item', sub: 'generic_name', as: 'medicine' }, { key: 'type', label: 'Type', as: 'words' }, { key: 'stock_quantity', label: 'Stock', as: 'stock' }, { key: 'units', label: 'Packs', as: 'packs' }, { key: 'low_stock_threshold', label: 'Low at' }, { key: 'expires_on', label: 'Next expiry', as: 'expiry' }],
    filters: [{ key: 'type', label: 'Products & medicines', options: options({ product: 'Products', pharmacy: 'Medicines' }) }],
    fields: productFields(null),
  },
  staff: {
    title: 'Staff', singular: 'team member', resource: 'staff', module: 'staff', search: 'Search name or title…',
    columns: [{ key: 'name', label: 'Name', image: 'image_url', sub: 'title' }, { key: 'kind', label: 'Role', as: 'words' }, { key: 'phone', label: 'Phone' }, { key: 'show_on_website', label: 'Website', as: 'bool' }, { key: 'status', label: 'Status', as: 'status' }],
    filters: [{ key: 'kind', label: 'Everyone', options: options({ doctor: 'Doctors', therapist: 'Therapists', receptionist: 'Receptionists', pharmacist: 'Pharmacists', other: 'Others' }) }],
    fields: [
      { name: 'name', label: 'Name', required: true }, { name: 'title', label: 'Title (e.g. Dermatologist)' },
      { name: 'kind', label: 'Role', type: 'select', required: true, initial: 'doctor', options: options({ doctor: 'Doctor', therapist: 'Therapist', receptionist: 'Receptionist', pharmacist: 'Pharmacist', other: 'Other' }) },
      { name: 'status', label: 'Status', type: 'select', options: ACTIVE, initial: 'active', required: true }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email', type: 'email' },
      { name: 'display_order', label: 'Order on website', type: 'number', initial: 0 }, { name: 'show_on_website', label: 'Show on the website', type: 'checkbox', initial: false },
      { name: 'bio', label: 'About', type: 'textarea', wide: true }, { name: 'image', label: 'Photo', type: 'image', wide: true, from: 'image_url' },
    ],
  },
  certificates: {
    title: 'Certificates', singular: 'certificate', resource: 'certificates', module: 'staff',
    hint: 'Registrations and certificates shown on the Doctors page of the website, in this order.',
    fields: [
      { name: 'title', label: 'Caption', required: true, wide: true, placeholder: 'e.g. PMDC Permanent Medical Registration' },
      { name: 'issuer', label: 'Issued by', placeholder: 'e.g. Pakistan Medical & Dental Council' }, { name: 'issued_year', label: 'Year', placeholder: 'e.g. 2020 or 2022 – 2024' },
      { name: 'staff_uuid', label: 'Doctor', type: 'lookup', resource: 'staff', from: 'staff' }, { name: 'show_on_website', label: 'Show on the website', type: 'checkbox', initial: true },
      {
        name: 'image', label: 'Certificate', type: 'image', wide: true, from: 'image_url', requiredOnCreate: true, pdf: true,
        hint: 'Cover the CNIC number, home address and private phone numbers before uploading: the website shows the certificate to everyone.',
      },
    ],
  },
  'website-gallery': {
    title: 'Website Gallery', singular: 'photo or video', resource: 'gallery', module: 'website',
    hint: "Photos and videos on the website's Gallery page, in this order. Patients' before-and-after photos never go here: they stay private in Before & After Gallery.",
    fields: [
      { name: 'media', label: 'Photo or video', type: 'media', wide: true, requiredOnCreate: true },
      { name: 'title', label: 'Caption', wide: true, placeholder: 'e.g. Our treatment room' },
      { name: 'show_on_website', label: 'Show on the website', type: 'checkbox', initial: true },
    ],
  },
  'youtube-shorts': {
    title: 'YouTube Shorts', singular: 'YouTube Short', resource: 'youtube-shorts', module: 'website', search: 'Search Shorts...',
    hint: 'Videos on the clinic homepage. Add individual YouTube links, edit titles, hide videos or delete them. Lower display orders appear first.',
    columns: [
      { key: 'title', label: 'Video', as: 'youtube-short' },
      { key: 'display_order', label: 'Order' },
      { key: 'show_on_website', label: 'On website', as: 'bool' },
    ],
    filters: [{ key: 'show_on_website', label: 'All visibility', options: options({ 1: 'Shown on website', 0: 'Hidden' }) }],
    fields: [
      { name: 'title', label: 'Title', required: true, wide: true },
      { name: 'youtube_url', label: 'YouTube link', required: true, wide: true, placeholder: 'https://www.youtube.com/shorts/...', help: 'Paste a single video link. Channel links cannot be played as a Short.' },
      { name: 'display_order', label: 'Display order', type: 'number', help: 'Lower numbers appear first. Leave blank to add at the end.' },
      { name: 'show_on_website', label: 'Show on the website', type: 'checkbox', initial: true },
    ],
  },
  expenses: {
    title: 'Expenses', singular: 'expense', resource: 'expenses', module: 'expenses', search: 'Search expense…', dates: true,
    columns: [{ key: 'title', label: 'Expense' }, { key: 'category', label: 'Category' }, { key: 'spent_on', label: 'Date', as: 'date' }, { key: 'method', label: 'Paid by', as: 'words' }, { key: 'amount', label: 'Amount', as: 'money' }],
    filters: [{ key: 'method', label: 'All methods', options: PAYMENT_METHODS }],
    fields: [
      { name: 'title', label: 'What for', required: true }, { name: 'category', label: 'Category' }, { name: 'amount', label: 'Amount (PKR)', type: 'money', required: true },
      { name: 'spent_on', label: 'Date', type: 'date', required: true, initial: today }, { name: 'method', label: 'Paid by', type: 'select', options: PAYMENT_METHODS, initial: 'cash', required: true }, { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
  payments: {
    title: 'Payments', singular: 'payment', resource: 'payments', module: 'billing', search: 'Search reference…', dates: true, readOnly: true,
    columns: [{ key: 'invoice', label: 'Invoice', as: 'ref' }, { key: 'paid_at', label: 'When', as: 'datetime' }, { key: 'method', label: 'Method', as: 'words' }, { key: 'reference', label: 'Reference' }, { key: 'kind', label: 'Type', as: 'status' }, { key: 'amount', label: 'Amount', as: 'money' }],
    filters: [{ key: 'method', label: 'All methods', options: PAYMENT_METHODS }, { key: 'kind', label: 'Payments & refunds', options: options({ payment: 'Payments', refund: 'Refunds' }) }],
    fields: [],
  },
  photos: {
    title: 'Before & After Gallery', singular: 'photo', resource: 'photos', module: 'photos',
    fields: [
      patientField, treatmentField(), { name: 'stage', label: 'Before or after', type: 'select', options: options({ before: 'Before', after: 'After' }), initial: 'before', required: true },
      { name: 'taken_on', label: 'Taken on', type: 'date', required: true, initial: today }, { name: 'image', label: 'Photo', type: 'image', wide: true, requiredOnCreate: true },
      { name: 'notes', label: 'Notes', type: 'textarea', wide: true }, { name: 'consent', label: 'The patient has agreed to this photo being kept in their file', type: 'checkbox', wide: true, initial: false },
    ],
  },
}

/**
 * A medicine or product, in the order a pharmacist sets one up: what it is, the unit its stock is counted
 * in and the packs it comes in (each with its own price), cost and limits, then the opening stock (a batch).
 */
function productFields(type) {
  // Kept inside: CLINIC_RESOURCES (above) calls this while the module loads, before any const below it exists.
  const DOSAGE_FORMS = ['tablet', 'capsule', 'syrup', 'suspension', 'drops', 'cream', 'ointment', 'gel', 'lotion', 'injection', 'sachet', 'powder', 'spray', 'soap', 'other']
  const MEDICINE_CATEGORIES = ['Tablets', 'Capsules', 'Syrups', 'Creams', 'Ointments', 'Gels', 'Injections', 'Drops', 'Skincare Products', 'Medical Supplies']
  const BASE_UNITS = ['tablet', 'capsule', 'ml', 'bottle', 'tube', 'sachet', 'vial', 'ampoule', 'piece', 'pack']
  const medicine = type !== 'product'
  return [
    { name: '_basic', type: 'section', label: 'Basic information', wide: true },
    { name: 'name', label: medicine ? 'Medicine name' : 'Name', required: true, placeholder: medicine ? 'e.g. Panadol' : '' },
    { name: 'generic_name', label: 'Generic name', placeholder: 'e.g. Paracetamol' },
    { name: 'brand', label: 'Brand' }, { name: 'manufacturer', label: 'Manufacturer' },
    { name: 'strength', label: 'Strength', placeholder: 'e.g. 500mg' },
    { name: 'dosage_form', label: 'Dosage form', type: 'select', options: options(Object.fromEntries(DOSAGE_FORMS.map((f) => [f, f[0].toUpperCase() + f.slice(1)]))) },
    { name: 'category', label: 'Category', suggestions: MEDICINE_CATEGORIES }, { name: 'sku', label: 'Code (SKU)' }, { name: 'barcode', label: 'Barcode' },
    { name: 'status', label: 'Status', type: 'select', options: ACTIVE, initial: 'active', required: true },
    { name: 'requires_prescription', label: 'Needs a prescription', type: 'checkbox', initial: type === 'pharmacy' },
    { name: 'description', label: 'Description', type: 'textarea', wide: true },
    { name: '_packs', type: 'section', label: 'Packaging & selling prices', hint: 'The unit stock is counted in, its price, and the packs it is bought and sold in.', wide: true },
    { name: 'base_unit', label: 'Counted in (base unit)', required: true, initial: medicine ? 'tablet' : 'piece', suggestions: BASE_UNITS, help: 'The smallest unit sold: a tablet, a ml, a tube…' },
    { name: 'price', label: 'Price of one base unit (PKR)', type: 'money', required: true, initial: 0 },
    { name: 'units', label: 'Packs', type: 'packaging', wide: true },
    { name: '_cost', type: 'section', label: 'Cost, limits and tax', wide: true },
    { name: 'cost_price', label: 'Cost of one base unit (PKR)', type: 'money', help: 'Purchases set this to what the latest batch cost.' },
    { name: 'mrp', label: 'MRP of one base unit (PKR)', type: 'money', help: 'No price may be above it.' },
    { name: 'min_price', label: 'Lowest selling price (PKR)', type: 'money' }, { name: 'tax_percent', label: 'Tax (%)', type: 'number', initial: 0 },
    { name: 'low_stock_threshold', label: 'Warn when stock reaches (base units)', type: 'number', required: true, initial: 5 },
    { name: '_opening', type: 'section', label: 'Opening stock', hint: 'Stock already on the shelf. New stock comes in through Purchases.', wide: true, createOnly: true },
    { name: 'opening_stock', label: 'Quantity (base units)', type: 'number', initial: 0, createOnly: true },
    { name: 'opening_batch_number', label: 'Batch number', createOnly: true, placeholder: 'OPENING' },
    { name: 'expires_on', label: 'Batch expiry', type: 'date', createOnly: true },
  ]
}
