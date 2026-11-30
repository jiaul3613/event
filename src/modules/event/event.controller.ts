import { Request, Response, NextFunction } from 'express';
import { createEventInDB, UpdateEventInput } from './event.service';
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

import { EventService } from './event.service';

const getAllEvents = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search : undefined;

    const events = await EventService.getAllEvents(search);

    res.status(200).json({
      success: true,
      message: 'Events retrieved successfully',
      data: events,
    });
  } catch (error) {
    next(error);
  }
};

const getEventById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const idParam = req.params.id;
    const eventId = Number(idParam);

    if (
      typeof idParam !== 'string' ||
      !/^\d+$/.test(idParam) ||
      !Number.isInteger(eventId) ||
      eventId <= 0
    ) {
      throw new AppError(400, 'Invalid event ID');
    }

    const event = await EventService.getEventById(eventId);

    res.status(200).json({
      success: true,
      message: 'Event retrieved successfully',
      data: event,
    });
  } catch (error) {
    next(error);
  }
};


const updateEvent = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const idParam = req.params.id;
    const eventId = Number(idParam);

    if (
      typeof idParam !== 'string' ||
      !/^\d+$/.test(idParam) ||
      !Number.isInteger(eventId) ||
      eventId <= 0
    ) {
      throw new AppError(400, 'Invalid event ID');
    }

    const user = req.user;
    if (!user || !user.id) {
      throw new AppError(401, 'Unauthorized');
    }

    const body = req.body ?? {};
    if (typeof body !== 'object' || Array.isArray(body)) {
      throw new AppError(400, 'Invalid request body');
    }

    const payload: UpdateEventInput = {};

    if ('title' in body) {
      if (typeof body.title !== 'string' || body.title.trim() === '') {
        throw new AppError(400, 'title must be a non-empty string');
      }
      payload.title = body.title.trim();
    }

    if ('description' in body) {
      if (
        typeof body.description !== 'string' ||
        body.description.trim() === ''
      ) {
        throw new AppError(400, 'description must be a non-empty string');
      }
      payload.description = body.description.trim();
    }

    if ('category' in body) {
      if (typeof body.category !== 'string' || body.category.trim() === '') {
        throw new AppError(400, 'category must be a non-empty string');
      }
      payload.category = body.category.trim();
    }

    if ('date' in body) {
      if (
        typeof body.date !== 'string' ||
        Number.isNaN(Date.parse(body.date))
      ) {
        throw new AppError(400, 'date must be a valid ISO date string');
      }
      payload.date = body.date;
    }

    if ('location' in body) {
      if (typeof body.location !== 'string' || body.location.trim() === '') {
        throw new AppError(400, 'location must be a non-empty string');
      }
      payload.location = body.location.trim();
    }

    if ('total_seats' in body) {
      if (
        typeof body.total_seats !== 'number' ||
        !Number.isInteger(body.total_seats) ||
        body.total_seats <= 0
      ) {
        throw new AppError(400, 'total_seats must be a positive integer');
      }
      payload.total_seats = body.total_seats;
    }

    if ('price' in body) {
      const numericPrice =
        typeof body.price === 'number' || typeof body.price === 'string'
          ? Number(body.price)
          : NaN;

      if (Number.isNaN(numericPrice) || numericPrice < 0) {
        throw new AppError(400, 'price must be a non-negative number');
      }
      payload.price = numericPrice;
    }

    const updatedEvent = await EventService.updateEvent(
      eventId,
      Number(user.id),
      payload
    );

    res.status(200).json({
      success: true,
      message: 'Event updated successfully',
      data: updatedEvent,
    });
  } catch (error) {
    next(error);
  }
};


const deleteEvent = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const idParam = req.params.id;
    const eventId = Number(idParam);

    if (
      typeof idParam !== 'string' ||
      !/^\d+$/.test(idParam) ||
      !Number.isInteger(eventId) ||
      eventId <= 0
    ) {
      throw new AppError(400, 'Invalid event ID');
    }

    const user = req.user;
    if (!user || !user.id) {
      throw new AppError(401, 'Unauthorized');
    }

    await EventService.deleteEvent(eventId, Number(user.id));

    res.status(200).json({
      success: true,
      message: 'Event deleted successfully',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};



export const EventController = {
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};
