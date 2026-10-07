/**
 * Pushes a Laravel 422 response's field errors into React Hook Form, so
 * server-side validation surfaces under the same inputs as client-side Zod
 * errors. Returns a message for anything that can't be shown inline — 500s,
 * network failures, throttling, and field errors with no input to render
 * under — so the caller can toast it.
 *
 * That last case used to be a silent dead end: file inputs are deliberately
 * NOT registered with RHF anywhere in this app (they're held in useState
 * beside a preview), so a 422 on `hero_image`/`photo`/`receipt`/... vanished
 * completely — setError() filed it against a field nothing renders, and this
 * returned null so the caller skipped the toast too. The user clicked Save
 * and saw absolutely nothing happen.
 *
 * `knownFields` — optionally, the names RHF actually has registered (e.g.
 * `Object.keys(schema.shape)`). Anything outside that list is returned to be
 * toasted. Prefer it: it's exact. Without it, the upload-field list below is
 * used as a good-enough fallback so no caller is silent by default.
 */
/**
 * Every upload field name the API validates, taken from the `image`/`file`
 * rules across app/Http/Requests. None of these is ever registered with RHF
 * (they live in useState beside a preview), so they're the fallback answer to
 * "which errors have nowhere to render?" for callers that don't pass an
 * explicit knownFields list. Passing knownFields is still preferred — it's
 * exact and can't drift as the backend grows new upload fields.
 */
const UNREGISTERED_UPLOAD_FIELDS = new Set([
  'image',
  'images',
  'new_images',
  'file',
  'hero_image',
  'background_image',
  'banner_image',
  'thumbnail',
  'featured_image',
  'og_image',
  'profile_image',
  'photo',
  'logo',
  'favicon',
  'receipt',
])

/** Laravel reports array-file errors per index, e.g. `images.0`. */
function isUploadField(field) {
  return UNREGISTERED_UPLOAD_FIELDS.has(field.split('.')[0])
}

export function applyApiErrors(error, setError, knownFields) {
  const response = error?.response
  const fieldErrors = response?.data?.errors

  if (response?.status === 422 && fieldErrors) {
    const undisplayable = []

    for (const [field, messages] of Object.entries(fieldErrors)) {
      const hasNowhereToRender = knownFields ? !knownFields.includes(field) : isUploadField(field)

      if (hasNowhereToRender) {
        undisplayable.push(messages[0])
        continue
      }
      setError(field, { type: 'server', message: messages[0] })
    }

    return undisplayable.length > 0 ? undisplayable.join(' ') : null
  }

  if (response?.status === 429) {
    return 'Too many attempts. Please wait a minute and try again.'
  }

  // A file bigger than PHP's post_max_size never reaches Laravel's router, so
  // there's no JSON envelope to read a message from — just an empty 413.
  if (response?.status === 413) {
    return 'That file is too large to upload. Please choose a smaller one.'
  }

  return response?.data?.message ?? 'Something went wrong. Please try again.'
}
