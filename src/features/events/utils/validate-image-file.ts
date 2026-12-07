// Client-side mirror of the backend's image asset limits, so a bad file fails
// before the draft is saved instead of after.
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** A createEventPage.errors key, or null when the file is fine. */
export function validateImageFile(file: File): 'coverTooBig' | 'imageType' | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'imageType';
  if (file.size > MAX_IMAGE_BYTES) return 'coverTooBig';
  return null;
}
