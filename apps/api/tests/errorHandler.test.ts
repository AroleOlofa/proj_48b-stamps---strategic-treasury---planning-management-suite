import express, { type Express } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  AppError,
  createErrorHandler,
  notFoundHandler,
} from '../src/middleware/errorHandler.js';
import type { Logger } from 'pino';

function createTestApp(isProduction: boolean) {
  const logger = { error: vi.fn(), warn: vi.fn() };
  const app: Express = express();
  app.get('/app-error', () => {
    throw new AppError(409, 'CONFLICT', 'Already exists', { field: 'name' });
  });
  app.get('/zod', () => {
    z.object({ name: z.string() }).parse({});
  });
  app.get('/boom', () => {
    throw new Error('secret internal detail');
  });
  app.get('/non-error', () => {
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    throw 'a string';
  });
  app.get('/server-app-error', () => {
    throw new AppError(502, 'UPSTREAM', 'Upstream failed', { hint: 'x' });
  });
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger as unknown as Logger, isProduction));
  return { app, logger };
}

describe('error handler', () => {
  it('maps AppError to its status, code, message and details', async () => {
    const { app, logger } = createTestApp(false);
    const res = await request(app).get('/app-error');
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      message: 'Already exists',
      details: { field: 'name' },
    });
    expect(logger.warn).toHaveBeenCalledOnce();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('maps ZodError to 400 VALIDATION_ERROR with issues', async () => {
    const { app, logger } = createTestApp(true);
    const res = await request(app).get('/zod');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('exposes the message of unknown errors outside production', async () => {
    const { app, logger } = createTestApp(false);
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(res.body.error.message).toBe('secret internal detail');
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('hides internals of 500 errors in production', async () => {
    const { app, logger } = createTestApp(true);
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Internal server error');
    expect(JSON.stringify(res.body)).not.toContain('secret internal detail');
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('uses a generic message for non-Error throws', async () => {
    const { app } = createTestApp(false);
    const res = await request(app).get('/non-error');
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe('Internal server error');
  });

  it('hides details of 5xx AppErrors in production but not elsewhere', async () => {
    const prod = await request(createTestApp(true).app).get('/server-app-error');
    expect(prod.status).toBe(502);
    expect(prod.body.error.message).toBe('Internal server error');
    expect(prod.body.error.details).toBeUndefined();

    const dev = await request(createTestApp(false).app).get('/server-app-error');
    expect(dev.body.error.message).toBe('Upstream failed');
    expect(dev.body.error.details).toEqual({ hint: 'x' });
  });

  it('returns a 404 AppError for unknown routes', async () => {
    const { app } = createTestApp(false);
    const res = await request(app).get('/unknown');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
