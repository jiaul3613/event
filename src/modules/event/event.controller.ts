import { Request, Response, NextFunction } from 'express';
import { createEventInDB } from './event.service';
import { AppError } from '../../utils/AppError';

<<<<<<< HEAD
export const createEvent = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw new AppError(401, 'Unauthorized');
=======
// event.controller.ts (createEvent)
const createEvent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizerId  = req.user?.id;
      if (!organizerId) {
        throw new AppError(401, "Unauthorized");
      }
  
      const eventData: Ievent = {
        ...req.body,
         organizer_id: organizerId ,
         
      };

      console.log(req.body);
  
      const result = await eventService.createEventDB(eventData);
  
      res.status(201).json({
        success: true,
        message: "Event created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
>>>>>>> a99466f640d76265f81baf2b22f5ad137197e0ae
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