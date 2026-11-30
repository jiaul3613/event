import { Router } from 'express';
import { BookingController } from './booking.controller';
import { authenticate, authorizeRoles } from '../../middleware/auth.middleware';

const router = Router();

router.post('/', authenticate, authorizeRoles('attendee', 'organizer'), BookingController.createBooking);
router.get('/', authenticate, BookingController.getUserBookings);
router.patch('/:id/cancel', authenticate, BookingController.cancelBooking);

export const BookingRoutes = router;