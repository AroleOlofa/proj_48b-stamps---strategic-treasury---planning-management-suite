import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type Router } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requestId } from './middleware/requestId.js';
import { createLogger } from './observability/logger.js';
import { createMetrics, type Metrics } from './observability/metrics.js';

export type ReadinessCheck = () => Promise<void> | void;

export interface AppDeps {
  logger?: Logger;
  metrics?: Metrics;
  corsOrigin?: string | string[];
  readinessCheck?: ReadinessCheck;
  /** Router mounted under /api/v1 for future feature routes. */
  apiRouter?: Router;
}

export function createApp(deps: AppDeps = {}): Express {
  const logger = deps.logger ?? createLogger('silent');
  const metrics = deps.metrics ?? createMetrics();
  const readinessCheck: ReadinessCheck = deps.readinessCheck ?? (() => undefined);

  const app = express();
  app.disable('x-powered-by');

  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => String((req as { id?: unknown }).id),
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: deps.corsOrigin ?? false, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(metrics.middleware);

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  app.get('/ready', async (_req, res) => {
    try {
      await readinessCheck();
      res.json({ status: 'ready' });
    } catch (err) {
      logger.warn({ err }, 'readiness check failed');
      res.status(503).json({ status: 'unavailable' });
    }
  });

  app.get('/metrics', metrics.handler);

  if (deps.apiRouter) {
    app.use('/api/v1', deps.apiRouter);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
