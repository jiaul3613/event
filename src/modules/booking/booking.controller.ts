import { Request, Response, NextFunction } from 'express';
import { BookingService } from './booking.service';
import { AppError } from '../../utils/AppError';

const createBooking = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = req.user;
    if (!user || !user.id) {
      throw new AppError(401, 'Unauthorized');
    }

    const { event_id, tickets_booked } = req.body ?? {};

    if (
      typeof event_id !== 'number' ||
      !Number.isInteger(event_id) ||
      event_id <= 0
    ) {
      throw new AppError(400, 'event_id must be a positive integer');
    }

    if (
      typeof tickets_booked !== 'number' ||
      !Number.isInteger(tickets_booked) ||
      tickets_booked <= 0
    ) {
      throw new AppError(400, 'tickets_booked must be a positive integer');
    }

    const booking = await BookingService.createBooking(Number(user.id), {
      event_id,
      tickets_booked,
    });

    res.status(201).json({
      success: true,
      message: 'Tickets booked successfully',
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

const getUserBookings = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const user = req.user;
      if (!user || !user.id) {
        throw new AppError(401, 'Unauthorized');
      }
  
      const bookings = await BookingService.getUserBookings(Number(user.id));
  
      res.status(200).json({
        success: true,
        message: 'Bookings retrieved successfully',
        data: bookings,
      });
    } catch (error) {
      next(error);
    }
};
  
const cancelBooking = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const idParam = req.params.id;
      const bookingId = Number(idParam);
  
      if (
        typeof idParam !== 'string' ||
        !/^\d+$/.test(idParam) ||
        !Number.isInteger(bookingId) ||
        bookingId <= 0
      ) {
        throw new AppError(400, 'Invalid booking ID');
      }
  
      const user = req.user;
      if (!user || !user.id) {
        throw new AppError(401, 'Unauthorized');
      }
  
      const cancelledBooking = await BookingService.cancelBooking(
        bookingId,
        Number(user.id)
      );
  
      res.status(200).json({
        success: true,
        message: 'Booking cancelled successfully',
        data: cancelledBooking,
      });
    } catch (error) {
      next(error);
    }
};
  

export const BookingController = {
    createBooking,
    getUserBookings,
    cancelBooking,
}

