import { Request, Response, NextFunction } from 'express';
import { z, ZodError } from 'zod';
import { AppError, IErrorDetail } from '../utils/AppError';

export const validateRequest = (schema:any) => {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsed = await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      }) as {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };

      if (parsed.body !== undefined) {
        req.body = parsed.body;
      }

      if (parsed.query !== undefined) {
        Object.defineProperty(req, 'query', {
          value: parsed.query,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }

      if (parsed.params !== undefined) {
        Object.defineProperty(req, 'params', {
          value: parsed.params,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const errors: IErrorDetail[] = error.issues.map((issue) => ({
          field: String(issue.path[issue.path.length - 1] ?? issue.path.join('.')),
          message: issue.message,
        }));

        next(new AppError(400, 'Validation Error', errors));
        return;
      }

      next(error);
    }
  };
};