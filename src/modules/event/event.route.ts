import { Router } from 'express';
<<<<<<< HEAD
import { authenticate, authorizeRoles } from '../../middleware/auth.middleware';
import { createEventSchema } from './event.validation';
import { createEvent } from './event.controller';

const router = Router();

router.post('/events', authenticate, authorizeRoles('organizer'), createEvent);

// validateRequest(createEventSchema), 
=======
import { eventController } from './event.controller';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

router.post('/events',requireAuth, eventController.createEvent);
// router.get('/events', eventController.getAllEvents);
// router.get('/events/:id', eventController.getSingleEvent);
// router.patch('/events/:id', eventController.updateEvent);
// router.delete('/events/:id', eventController.deleteEvent);
>>>>>>> a99466f640d76265f81baf2b22f5ad137197e0ae

export default router;