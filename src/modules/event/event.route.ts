import { Router } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.middleware';
import { createEventSchema } from './event.validation';
import { createEvent } from './event.controller';

const router = Router();

router.post('/events', authenticate, authorizeRoles('organizer'), createEvent);

// validateRequest(createEventSchema), 

export default router;