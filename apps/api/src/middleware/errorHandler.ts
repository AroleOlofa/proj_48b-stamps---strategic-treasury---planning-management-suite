import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import type { Logger } from 'pino';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`));
}

export function createErrorHandler(logger: Logger, isProduction: boolean) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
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
    } else if (err instanceof Error && !isProduction) {
      message = err.message;
    }

    const requestId = req.id === undefined ? undefined : String(req.id);
    const logPayload = { err, requestId, status, code };
    if (status >= 500) {
      logger.error(logPayload, message);
    } else {
      logger.warn(logPayload, message);
    }

    const exposeDetails = details !== undefined && (status < 500 || !isProduction);
    res.status(status).json({
      error: {
        code,
        message: status >= 500 && isProduction ? 'Internal server error' : message,
        requestId,
        ...(exposeDetails ? { details } : {}),
      },
    });
  };
}
