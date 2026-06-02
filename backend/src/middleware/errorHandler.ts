/**
 * Central error handler. Converts any thrown error into the mandated
 * `{ error_code, message }` JSON shape with the correct HTTP status.
 * Known AppErrors pass through their code/status; anything unexpected is
 * masked as a generic 500 (no internals leaked to clients).
 */
import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error_code: 'NOT_FOUND',
    message: 'The requested resource was not found.',
  });
}

// Express identifies error middleware by its 4-arg signature; `next` is required.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error_code: err.errorCode,
      message: err.message,
    });
    return;
  }

  // Unexpected error — log server-side, return a safe generic response.
  console.error('[unhandled error]', err);
  res.status(500).json({
    error_code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred.',
  });
}
