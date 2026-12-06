import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';

export const REQUEST_ID_HEADER = 'x-request-id';

const UUID_LIKE = /^[0-9a-zA-Z][0-9a-zA-Z-]{7,63}$/;

export const requestId: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  const incoming = req.headers[REQUEST_ID_HEADER];
  const candidate = Array.isArray(incoming) ? incoming[0] : incoming;
  const id = candidate && UUID_LIKE.test(candidate) ? candidate : randomUUID();
  Object.assign(req, { id });
  res.setHeader(REQUEST_ID_HEADER, id);
  next();
};
