/**
 * Bearer-token authentication middleware.
 * Extracts `Authorization: Bearer <token>` and compares against the expected
 * token for the route group. Emits a 401 UNAUTHORIZED (via AppError) on any
 * missing/malformed/incorrect token.
 */
import { Request, Response, NextFunction } from 'express';
import { config } from '../config';
import { Errors } from '../errors/AppError';

function extractBearerToken(req: Request): string | null {
  const header = req.header('authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

function requireToken(expected: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token || token !== expected) {
      next(Errors.unauthorized());
      return;
    }
    next();
  };
}

/** Protects the reseller API. */
export const requireResellerAuth = requireToken(config.auth.resellerToken);

/** Protects the admin API. */
export const requireAdminAuth = requireToken(config.auth.adminToken);
