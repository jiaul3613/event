import express, { Application, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import authRouter from './modules/auth/auth.route';
import eventRouter from './modules/event/event.route';
import { BookingRoutes } from './modules/booking/booking.route';

const app: Application = express();

// Global Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check
app.get('/', (req: Request, res: Response) => {
  res.status(200).json({ success: true, message: 'Server is running' });
});

// API Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/events', eventRouter);
app.use('/api/v1/bookings', BookingRoutes);

// 404 Handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

export default app;