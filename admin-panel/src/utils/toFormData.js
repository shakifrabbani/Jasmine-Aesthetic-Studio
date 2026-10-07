/**
 * Converts a plain values object into FormData for a multipart request.
 * Booleans become '1'/'0' (matches what the rest of the app's checkboxes send
 * and what Laravel's `boolean` rule expects). Only null/undefined are
 * dropped — an empty string IS sent, deliberately: it's how a caller clears
 * an optional field (e.g. removing a discount price) on an update. Omitting
 * the key entirely would leave the old value untouched server-side instead
 * of clearing it, since Eloquent's update() only touches keys it's given.
 * Callers that want "no image field at all" (i.e. don't touch the existing
 * image) simply don't put `image` in `values` — that's not this function's
 * job to guess.
 *
 * Array values (e.g. a list of service uuids) are sent as repeated
 * `key[]` fields, matching how Laravel expects multipart arrays. An empty
 * array is sent as an explicit empty marker so a PUT can clear a
 * previously-set list — omitting the key entirely would leave it untouched
 * server-side, same reasoning as the empty-string case above.
 */
export function toFormData(values) {
  const formData = new FormData()

  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) continue

    if (Array.isArray(value)) {
      if (value.length === 0) {
        formData.append(`${key}[]`, '')
      } else {
        value.forEach((item) => formData.append(`${key}[]`, String(item)))
      }
    } else if (typeof value === 'boolean') {
      formData.append(key, value ? '1' : '0')
    } else if (value instanceof File) {
      formData.append(key, value)
    } else if (typeof value === 'object') {
      // Plain nested object (e.g. business_hours, social_media) — multipart
      // can't carry structured data, so it travels as a JSON string; the
      // backend's prepareForValidation() decodes it back before validation.
      formData.append(key, JSON.stringify(value))
    } else {
      formData.append(key, String(value))
    }
  }

  return formData
}
