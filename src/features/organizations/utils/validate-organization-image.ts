// Mirrors the backend's organization image limits (UploadOrganizationImageUseCase
// and the multer limit on the logo/banner routes) so a bad file fails before
// it leaves the browser.
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export type OrganizationImageValidationError = 'imageType' | 'imageTooBig';

export function validateOrganizationImage(file: File): OrganizationImageValidationError | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'imageType';
  if (file.size > MAX_IMAGE_BYTES) return 'imageTooBig';
  return null;
}
