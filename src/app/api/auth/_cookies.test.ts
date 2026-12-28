import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function loadApiUrl() {
  vi.resetModules();
  return (await import('./_cookies')).API_URL;
}

describe('auth routes API_URL', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', undefined);
    vi.stubEnv('API_INTERNAL_URL', undefined);
    vi.stubEnv('NEXT_PUBLIC_API_URL', undefined);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('uses the internal address when the public one is this same server', async () => {
    vi.stubEnv('API_INTERNAL_URL', 'https://api.example.com/api/');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://localhost:3000/api');
    expect(await loadApiUrl()).toBe('https://api.example.com/api');
  });

  it('keeps API_URL first and the public address as the fallback', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://public.example.com/api');
    expect(await loadApiUrl()).toBe('http://public.example.com/api');
    vi.stubEnv('API_INTERNAL_URL', 'http://internal.example.com/api');
    vi.stubEnv('API_URL', 'http://explicit.example.com/api');
    expect(await loadApiUrl()).toBe('http://explicit.example.com/api');
  });
});
