import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

describe('loadEnv', () => {
  it('applies defaults for an empty source', () => {
    const env = loadEnv({});
    expect(env.NODE_ENV).toBe('development');
    expect(env.API_PORT).toBe(3000);
    expect(env.LOG_LEVEL).toBe('info');
    expect(env.CORS_ORIGIN).toBe('http://localhost:5173');
    expect(env.JWT_ACCESS_TTL).toBe('15m');
    expect(env.JWT_REFRESH_TTL).toBe('7d');
    expect(env.DATABASE_URL).toBeUndefined();
  });

  it('coerces API_PORT from a string', () => {
    expect(loadEnv({ API_PORT: '8080' }).API_PORT).toBe(8080);
  });

  it('rejects an invalid port', () => {
    expect(() => loadEnv({ API_PORT: 'abc' })).toThrow(/Invalid environment configuration: API_PORT/);
    expect(() => loadEnv({ API_PORT: '70000' })).toThrow(/API_PORT/);
    expect(() => loadEnv({ API_PORT: '-1' })).toThrow(/API_PORT/);
  });

  it('rejects an invalid NODE_ENV and LOG_LEVEL', () => {
    expect(() => loadEnv({ NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
    expect(() => loadEnv({ LOG_LEVEL: 'loud' })).toThrow(/LOG_LEVEL/);
  });

  it('rejects short JWT secrets', () => {
    expect(() => loadEnv({ JWT_ACCESS_SECRET: 'short' })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('leaves DATABASE_URL undefined in production when it is missing', () => {
    const env = loadEnv({ NODE_ENV: 'production' });
    expect(env.NODE_ENV).toBe('production');
    expect(env.DATABASE_URL).toBeUndefined();
  });

  it('passes DATABASE_URL through when provided', () => {
    const url = 'postgresql://user:pass@localhost:5432/stamps';
    expect(loadEnv({ NODE_ENV: 'production', DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });
});
