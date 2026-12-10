import { describe, it, expect } from 'vitest';
import { validateOrganizationImage } from './validate-organization-image';

const MB = 1024 * 1024;

function imageFile(type: string, sizeBytes: number): File {
  return new File([new Uint8Array(sizeBytes)], 'img', { type });
}

describe('validateOrganizationImage', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])('accepts %s', (type) => {
    expect(validateOrganizationImage(imageFile(type, 1024))).toBeNull();
  });

  it('rejects a non-image type', () => {
    expect(validateOrganizationImage(imageFile('application/pdf', 1024))).toBe('imageType');
  });

  it('rejects an svg, which the backend does not accept', () => {
    expect(validateOrganizationImage(imageFile('image/svg+xml', 1024))).toBe('imageType');
  });

  it('accepts a file of exactly 5 MB', () => {
    expect(validateOrganizationImage(imageFile('image/png', 5 * MB))).toBeNull();
  });

  it('rejects a file just above 5 MB', () => {
    expect(validateOrganizationImage(imageFile('image/png', 5 * MB + 1))).toBe('imageTooBig');
  });

  it('checks the type before the size', () => {
    expect(validateOrganizationImage(imageFile('application/pdf', 10 * MB))).toBe('imageType');
  });
});
