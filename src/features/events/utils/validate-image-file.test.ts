import { describe, expect, it } from 'vitest';
import { validateImageFile } from './validate-image-file';

const MB = 1024 * 1024;
function fileOf(size: number, type: string): File {
  const file = new File(['x'], 'image', { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('validateImageFile', () => {
  it('refuses an image over 10 MB', () => {
    expect(validateImageFile(fileOf(11 * MB, 'image/png'))).toBe('coverTooBig');
  });

  it('refuses a GIF', () => {
    expect(validateImageFile(fileOf(1 * MB, 'image/gif'))).toBe('imageType');
  });

  it('accepts a 2 MB WebP and exactly 10 MB', () => {
    expect(validateImageFile(fileOf(2 * MB, 'image/webp'))).toBeNull();
    expect(validateImageFile(fileOf(10 * MB, 'image/jpeg'))).toBeNull();
  });
});
