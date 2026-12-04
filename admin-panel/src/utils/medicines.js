/** The picker's choice for a medicine not in the clinic's pharmacy, written by name. */
export const OTHER_MEDICINE = '__other'
const OTHER = OTHER_MEDICINE

/** A consultation's medicines as the form edits them. */
export const medicinesValue = (record) =>
  (record?.medicines ?? []).map((m) => ({
    uuid: m.uuid,
    product_uuid: m.product?.uuid ?? OTHER,
    name: m.product ? '' : m.name,
    quantity: String(m.quantity),
    dosage: m.dosage ?? '',
    dispensed: m.dispensed_quantity ?? 0,
  }))

/** …and as the API takes them. */
export const medicinesPayload = (rows) =>
  rows.map((r) => ({
    uuid: r.uuid ?? null,
    product_uuid: r.product_uuid && r.product_uuid !== OTHER ? r.product_uuid : null,
    name: r.product_uuid === OTHER ? r.name.trim() : null,
    quantity: Number(r.quantity) || 0,
    dosage: r.dosage.trim() || null,
  }))
