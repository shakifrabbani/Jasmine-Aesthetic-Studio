/**
 * Client-side pre-check for image pickers, mirroring the backend's
 * `['image', 'max:5120']` rule so an oversized file is caught the instant
 * it's chosen rather than after a failed upload round-trip.
 *
 * Kept deliberately in sync with two server limits:
 *   - Laravel's `max:5120` (5 MB) validation rule on every image field
 *   - PHP's `upload_max_filesize` (20 MB) / `post_max_size` (25 MB), which
 *     must stay comfortably ABOVE this number — when PHP rejects a file the
 *     request dies before Laravel's rules run and the error message becomes
 *     the misleading "failed to upload" instead of a size complaint.
 *
 * Returns an error string, or null when the file is acceptable.
 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

function asMb(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function validateImageFile(file, maxBytes = MAX_IMAGE_BYTES) {
  if (!file.type.startsWith('image/')) {
    return 'That file is not an image. Please choose a JPG, PNG or WebP.'
  }

  if (file.size > maxBytes) {
    return `Image must be under ${asMb(maxBytes)} — this one is ${asMb(file.size)}. Please resize or compress it.`
  }

  return null
}
