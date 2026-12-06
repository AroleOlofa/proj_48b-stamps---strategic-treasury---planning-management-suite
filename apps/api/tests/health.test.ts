import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/observability/logger.js';

const logger = createLogger('silent');

describe('GET /health', () => {
  it('returns ok status with uptime and a request id header', async () => {
    const res = await request(createApp({ logger })).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.uptime).toBe('number');
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('echoes a valid incoming x-request-id', async () => {
    const res = await request(createApp({ logger }))
      .get('/health')
      .set('x-request-id', 'abc12345-test');
    expect(res.headers['x-request-id']).toBe('abc12345-test');
  });

  it('replaces an invalid incoming x-request-id', async () => {
    const res = await request(createApp({ logger })).get('/health').set('x-request-id', 'bad id!');
    expect(res.headers['x-request-id']).not.toBe('bad id!');
    expect(res.headers['x-request-id']).toBeTruthy();
  });
});

describe('GET /ready', () => {
  it('returns ready when no readiness check is configured', async () => {
    const res = await request(createApp({ logger })).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ready' });
  });

  it('returns ready when the readiness check passes', async () => {
    const readinessCheck = vi.fn().mockResolvedValue(undefined);
    const res = await request(createApp({ logger, readinessCheck })).get('/ready');
    expect(res.status).toBe(200);
    expect(readinessCheck).toHaveBeenCalledOnce();
  });

  it('returns 503 when the readiness check fails', async () => {
    const readinessCheck = vi.fn().mockRejectedValue(new Error('db down'));
    const res = await request(createApp({ logger, readinessCheck })).get('/ready');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'not_ready' });
  });
});

describe('unknown routes', () => {
  it('returns a JSON 404 with the error shape and request id', async () => {
    const res = await request(createApp({ logger })).get('/nope');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('/nope');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });
});
