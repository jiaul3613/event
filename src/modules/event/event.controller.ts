import { Request, Response, NextFunction } from 'express';
import { createEventInDB } from './event.service';
import { AppError } from '../../utils/AppError';

export const createEvent = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError(401, 'Unauthorized');
    }

    const event = await createEventInDB(req.body, req.user.id);

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: event,
    });
  } catch (error) {
    next(error);
  }
};