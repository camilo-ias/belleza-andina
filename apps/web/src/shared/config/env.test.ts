import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('uses /api as the default API base URL', () => {
    expect(parseEnv({}).apiBaseUrl).toBe('/api');
  });

  it('accepts an absolute URL and removes trailing slashes', () => {
    expect(
      parseEnv({ VITE_API_BASE_URL: 'https://api.example.com/' }).apiBaseUrl,
    ).toBe('https://api.example.com');
  });

  it('rejects a value that is neither a path nor an http(s) URL', () => {
    expect(() => parseEnv({ VITE_API_BASE_URL: 'api.example.com' })).toThrow(
      /VITE_API_BASE_URL/,
    );
  });
});
