import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requestId } from './middleware/requestId.js';
import { createMetrics, type Metrics } from './observability/metrics.js';

export interface AppDeps {
  logger: Logger;
  corsOrigin?: string;
  isProduction?: boolean;
  metrics?: Metrics;
  readinessCheck?: () => Promise<void> | void;
  apiRouter?: Router;
}

export function createApp(deps: AppDeps): Express {
  const { logger, corsOrigin = '*', isProduction = false, readinessCheck } = deps;
  const metrics = deps.metrics ?? createMetrics();
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestId);
  app.use(pinoHttp({ logger, genReqId: (req) => req.id ?? '' }));
  app.use(metrics.middleware);

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  app.get('/ready', async (_req, res) => {
    try {
      await readinessCheck?.();
      res.json({ status: 'ready' });
    } catch (err) {
      logger.warn({ err }, 'readiness check failed');
      res.status(503).json({ status: 'not_ready' });
    }
  });

  app.get('/metrics', metrics.handler);

  // Mount point for future routers
  app.use('/api/v1', deps.apiRouter ?? Router());

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger, isProduction));

  return app;
}
