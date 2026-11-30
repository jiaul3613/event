import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.middleware';
import { createEventSchema } from './event.validation';
import { createEvent, EventController } from './event.controller';

const router = Router();

router.post('/', authenticate, authorizeRoles('organizer'), createEvent);
router.get( '/', EventController.getAllEvents);
router.get( '/:id', EventController.getEventById);
router.patch('/:id', authenticate, authorizeRoles('organizer'), EventController.updateEvent);
router.delete('/:id',authenticate, authorizeRoles('organizer'),EventController.deleteEvent  );

// validateRequest(createEventSchema), 

export default router;