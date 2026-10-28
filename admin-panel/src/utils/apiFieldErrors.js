/**
 * Splits a failed API call into per-field messages (Laravel 422) and one
 * general message, for the payroll modals, which keep their form state in
 * plain useState rather than React Hook Form.
 * @returns {{fields: Record<string,string>, message: string|null}}
 */
export function apiFieldErrors(error) {
  const response = error?.response
  const raw = response?.data?.errors

  if (response?.status === 422 && raw) {
    const fields = Object.fromEntries(Object.entries(raw).map(([field, messages]) => [field, messages[0]]))
    return { fields, message: null }
  }
  if (response?.status === 429) return { fields: {}, message: 'Too many attempts. Please wait a minute and try again.' }
  if (response?.status === 403) return { fields: {}, message: response?.data?.message ?? 'You do not have permission to do that.' }

  return { fields: {}, message: response?.data?.message ?? 'Something went wrong. Please try again.' }
}
