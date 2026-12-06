import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';
import type { Logger } from 'pino';
import { ZodError } from 'zod';

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ErrorBody {
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: unknown;
  };
}

function getRequestId(res: Response): string | undefined {
  const value = res.getHeader('x-request-id');
  return typeof value === 'string' ? value : undefined;
}

function getLogger(req: Request): Logger | undefined {
  return (req as Request & { log?: Logger }).log;
}

function httpStatusOf(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const { status, statusCode } = err as { status?: unknown; statusCode?: unknown };
    const value = typeof status === 'number' ? status : statusCode;
    if (typeof value === 'number' && value >= 400 && value < 600) {
      return value;
    }
  }
  return undefined;
}

export const notFoundHandler: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`));
};

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const isProduction = process.env.NODE_ENV === 'production';
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Internal server error';
  let details: unknown;

  if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    details = err.issues;
  } else {
    const clientStatus = httpStatusOf(err);
    if (clientStatus !== undefined && clientStatus < 500) {
      status = clientStatus;
      code = 'BAD_REQUEST';
      message = err instanceof Error ? err.message : 'Bad request';
    } else if (!isProduction && err instanceof Error) {
      message = err.message;
    }
  }

  const logger = getLogger(req);
  if (status >= 500) {
    logger?.error({ err }, message);
  } else {
    logger?.warn({ err, status, code }, message);
  }

  const body: ErrorBody = { error: { code, message, requestId: getRequestId(res) } };
  if (details !== undefined && (status < 500 || !isProduction)) {
    body.error.details = details;
  }
  res.status(status).json(body);
};
