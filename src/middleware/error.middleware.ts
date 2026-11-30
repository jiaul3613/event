import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, IErrorDetail } from '../utils/AppError';

interface PgError extends Error {
  code?: string;
  detail?: string;
}

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // 1. Operational application errors (400, 401, 403, 404, 409, etc.)
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors && err.errors.length > 0 ? { errors: err.errors } : {}),
    });
    return;
  }

  // 2. Zod validation errors -> 400 Bad Request with field details
  if (err instanceof ZodError) {
    const errors: IErrorDetail[] = err.issues.map((issue) => ({
      field: String(issue.path[issue.path.length - 1] ?? issue.path.join('.')),
      message: issue.message,
    }));

    res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors,
    });
    return;
  }

  // 3. Common PostgreSQL constraint errors (never expose raw SQL/stack traces)
  const pgErr = err as PgError;
  if (pgErr?.code === '23505') {
    res.status(409).json({
      success: false,
      message: 'Duplicate record conflict',
    });
    return;
  }

  if (pgErr?.code === '22P02' || pgErr?.code === '23503' || pgErr?.code === '23514') {
    res.status(400).json({
      success: false,
      message: 'Invalid input or constraint violation',
    });
    return;
  }

  // 4. Fallback for unexpected errors -> 500 Internal Server Error
  res.status(500).json({
    success: false,
    message: 'Internal Server Error',
  });
};