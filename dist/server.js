
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    

// src/app.ts
import express from "express";
import cors from "cors";

// src/modules/auth/auth.route.ts
import { Router } from "express";

// src/config/db.ts
import { Pool } from "pg";

// src/config/env.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({
  path: path.join(process.cwd(), ".env")
});
var config = {
  prot: process.env.PORT,
  node_env: process.env.NODE_ENV,
  connection_string: process.env.DATABASE_URL,
  jwt_secret: process.env.JWT_SECRET
};
var env_default = config;

// src/config/db.ts
var pool = new Pool({
  connectionString: env_default.connection_string
});

// src/utils/passwordHelper.ts
import bcrypt from "bcrypt";
var hashPasword = async (password) => {
  return await bcrypt.hash(password, 10);
};
var compareHash = async (password, hashpasword) => {
  return await bcrypt.compare(password, hashpasword);
};
var passwordHelper = {
  hashPasword,
  compareHash
};

// src/modules/auth/auth.service.ts
import jwt from "jsonwebtoken";
var signup = async (payload) => {
  const { name, email, password, role } = payload;
  const hashedPassword = await passwordHelper.hashPasword(password);
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role`,
    [name, email, hashedPassword, role || "attendee"]
  );
  return result.rows[0];
};
var login = async (email, password) => {
  const isExist = await pool.query(
    `SELECT * FROM users WHERE email = $1`,
    [email]
  );
  const user = isExist.rows[0];
  if (!user) {
    const error = new Error("User not found with this email");
    error.statusCode = 404;
    throw error;
  }
  const isPasswordMatched = await passwordHelper.compareHash(
    password,
    user.password
  );
  if (!isPasswordMatched) {
    const error = new Error("invalid email or password");
    error.statusCode = 401;
    throw error;
  }
  const jwtPayload = {
    id: user.id,
    email: user.email,
    role: user.role
  };
  const token = jwt.sign(
    jwtPayload,
    env_default.jwt_secret,
    { expiresIn: "1d" }
  );
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
};
var authService = {
  signup,
  login
};

// src/modules/auth/auth.controller.ts
var signup2 = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({
        success: false,
        message: "Name, email, and password are required"
      });
      return;
    }
    const result = await authService.signup(req.body);
    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: result
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      res.status(409).json({
        success: false,
        message: "Email already registered"
      });
      return;
    }
    {
      res.status(400).json({
        success: false,
        message: "invalid email or password"
      });
      return;
    }
    next(error);
  }
};
var login2 = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
      return;
    }
    const { user, token } = await authService.login(email, password);
    res.status(200).json({
      success: true,
      message: "Login successfull",
      data: { token, user }
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: error instanceof Error ? error.message : "invalid email or password"
    });
  }
};
var authController = {
  signup: signup2,
  login: login2
};

// src/modules/auth/auth.route.ts
var router = Router();
router.post("/signup", authController.signup);
router.post("/login", authController.login);
var auth_route_default = router;

// src/modules/event/event.route.ts
import { Router as Router2 } from "express";

// src/middleware/auth.middleware.ts
import jwt2 from "jsonwebtoken";

// src/utils/AppError.ts
var AppError = class extends Error {
  statusCode;
  isOperational;
  errors;
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
};

// src/middleware/auth.middleware.ts
var extractToken = (authHeader) => {
  if (!authHeader) {
    return null;
  }
  const trimmed = authHeader.trim();
  if (!trimmed) {
    return null;
  }
  const parts = trimmed.split(/\s+/);
  const [first, second] = parts;
  if (parts.length === 2 && first?.toLowerCase() === "bearer") {
    return second ?? null;
  }
  if (parts.length === 1) {
    return first ?? null;
  }
  return null;
};
var authenticate = (req, _res, next) => {
  try {
    const token = extractToken(req.headers.authorization);
    if (!token) {
      throw new AppError(401, "Unauthorized: Missing authentication token");
    }
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET environment variable is not configured");
    }
    const decoded = jwt2.verify(token, secret);
    if (typeof decoded !== "object" || decoded === null || typeof decoded.id !== "number" || decoded.role !== "attendee" && decoded.role !== "organizer") {
      throw new AppError(401, "Unauthorized: Invalid token payload");
    }
    const user = {
      id: decoded.id,
      role: decoded.role
    };
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    if (error instanceof jwt2.JsonWebTokenError || error instanceof jwt2.TokenExpiredError || error instanceof jwt2.NotBeforeError) {
      next(new AppError(401, "Unauthorized: Invalid or expired token"));
      return;
    }
    next(error);
  }
};
var authorizeRoles = (...allowedRoles) => {
  return (req, _res, next) => {
    try {
      if (!req.user) {
        throw new AppError(401, "Unauthorized");
      }
      if (!allowedRoles.includes(req.user.role)) {
        throw new AppError(403, "Forbidden: Insufficient permissions");
      }
      next();
    } catch (error) {
      next(error);
    }
  };
};

// src/modules/event/event.service.ts
var createEventInDB = async (payload, organizerId) => {
  const { title, description, category, date, location, total_seats, price } = payload;
  const query = `
    INSERT INTO events (
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING
      id,
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id,
      created_at,
      updated_at;
  `;
  const values = [
    title,
    description,
    category,
    date,
    location,
    total_seats,
    total_seats,
    // initialized equal to total_seats
    price,
    organizerId
  ];
  const result = await pool.query(query, values);
  return result.rows[0];
};
var getAllEvents = async (search) => {
  if (search && search.trim() !== "") {
    const searchPattern = `%${search.trim()}%`;
    const query2 = `
      SELECT *
      FROM events
      WHERE title ILIKE $1 OR description ILIKE $1
      ORDER BY created_at DESC
    `;
    const result2 = await pool.query(query2, [searchPattern]);
    return result2.rows;
  }
  const query = `
    SELECT *
    FROM events
    ORDER BY created_at DESC
  `;
  const result = await pool.query(query);
  return result.rows;
};
var getEventById = async (eventId) => {
  const eventResult = await pool.query(
    `
      SELECT *
      FROM events
      WHERE id = $1
    `,
    [eventId]
  );
  if (eventResult.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }
  const event = eventResult.rows[0];
  const organizerResult = await pool.query(
    `
      SELECT id, name, email
      FROM users
      WHERE id = $1
    `,
    [event.organizer_id]
  );
  const organizer = organizerResult.rows[0] ?? null;
  return {
    ...event,
    organizer
  };
};
var ALLOWED_FIELDS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price"
];
var updateEvent = async (eventId, userId, payload) => {
  const existingResult = await pool.query(
    `
      SELECT *
      FROM events
      WHERE id = $1
    `,
    [eventId]
  );
  if (existingResult.rowCount === 0) {
    throw new AppError(404, "Event not found");
  }
  const existingEvent = existingResult.rows[0];
  if (existingEvent.organizer_id !== userId) {
    throw new AppError(403, "You are not allowed to update this event");
  }
  const updates = {};
  for (const field of ALLOWED_FIELDS) {
    if (payload[field] !== void 0) {
      updates[field] = payload[field];
    }
  }
  if (Object.keys(updates).length === 0) {
    throw new AppError(400, "At least one updatable field is required");
  }
  if (updates.total_seats !== void 0) {
    const newTotalSeats = Number(updates.total_seats);
    if (!Number.isInteger(newTotalSeats) || newTotalSeats <= 0) {
      throw new AppError(400, "total_seats must be a positive integer");
    }
    const soldResult = await pool.query(
      `
        SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
        FROM bookings
        WHERE event_id = $1 AND status = 'confirmed'
      `,
      [eventId]
    );
    const soldTickets = Number(soldResult.rows[0]?.sold ?? 0);
    const recalculatedAvailableSeats = newTotalSeats - soldTickets;
    if (recalculatedAvailableSeats < 0) {
      throw new AppError(
        400,
        `total_seats cannot be less than confirmed tickets already sold (${soldTickets})`
      );
    }
    updates.total_seats = newTotalSeats;
    updates.available_seats = recalculatedAvailableSeats;
  }
  const setClauses = [];
  const values = [];
  let paramIndex = 1;
  for (const [column, value] of Object.entries(updates)) {
    setClauses.push(`${column} = $${paramIndex}`);
    values.push(value);
    paramIndex++;
  }
  setClauses.push(`updated_at = NOW()`);
  values.push(eventId);
  const query = `
    UPDATE events
    SET ${setClauses.join(", ")}
    WHERE id = $${paramIndex}
    RETURNING *
  `;
  const updatedResult = await pool.query(query, values);
  return updatedResult.rows[0];
};
var deleteEvent = async (eventId, userId) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const eventResult = await client.query(
      `
        SELECT id, organizer_id
        FROM events
        WHERE id = $1
        FOR UPDATE
      `,
      [eventId]
    );
    if (eventResult.rowCount === 0) {
      throw new AppError(404, "Event not found");
    }
    const event = eventResult.rows[0];
    if (event.organizer_id !== userId) {
      throw new AppError(403, "You are not allowed to delete this event");
    }
    const confirmedBookingsResult = await client.query(
      `
        SELECT 1
        FROM bookings
        WHERE event_id = $1 AND status = 'confirmed'
        LIMIT 1
      `,
      [eventId]
    );
    if ((confirmedBookingsResult.rowCount ?? 0) > 0) {
      throw new AppError(
        400,
        "Cannot delete event because it has confirmed bookings"
      );
    }
    await client.query(
      `
        DELETE FROM bookings
        WHERE event_id = $1
      `,
      [eventId]
    );
    await client.query(
      `
        DELETE FROM events
        WHERE id = $1
      `,
      [eventId]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var EventService = {
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent
};

// src/modules/event/event.controller.ts
var createEvent = async (req, res, next) => {
  try {
    if (!req.user) {
      throw new AppError(401, "Unauthorized");
    }
    const event = await createEventInDB(req.body, req.user.id);
    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event
    });
  } catch (error) {
    next(error);
  }
};
var getAllEvents2 = async (req, res, next) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : void 0;
    const events = await EventService.getAllEvents(search);
    res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: events
    });
  } catch (error) {
    next(error);
  }
};
var getEventById2 = async (req, res, next) => {
  try {
    const idParam = req.params.id;
    const eventId = Number(idParam);
    if (typeof idParam !== "string" || !/^\d+$/.test(idParam) || !Number.isInteger(eventId) || eventId <= 0) {
      throw new AppError(400, "Invalid event ID");
    }
    const event = await EventService.getEventById(eventId);
    res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: event
    });
  } catch (error) {
    next(error);
  }
};
var updateEvent2 = async (req, res, next) => {
  try {
    const idParam = req.params.id;
    const eventId = Number(idParam);
    if (typeof idParam !== "string" || !/^\d+$/.test(idParam) || !Number.isInteger(eventId) || eventId <= 0) {
      throw new AppError(400, "Invalid event ID");
    }
    const user = req.user;
    if (!user || !user.id) {
      throw new AppError(401, "Unauthorized");
    }
    const body = req.body ?? {};
    if (typeof body !== "object" || Array.isArray(body)) {
      throw new AppError(400, "Invalid request body");
    }
    const payload = {};
    if ("title" in body) {
      if (typeof body.title !== "string" || body.title.trim() === "") {
        throw new AppError(400, "title must be a non-empty string");
      }
      payload.title = body.title.trim();
    }
    if ("description" in body) {
      if (typeof body.description !== "string" || body.description.trim() === "") {
        throw new AppError(400, "description must be a non-empty string");
      }
      payload.description = body.description.trim();
    }
    if ("category" in body) {
      if (typeof body.category !== "string" || body.category.trim() === "") {
        throw new AppError(400, "category must be a non-empty string");
      }
      payload.category = body.category.trim();
    }
    if ("date" in body) {
      if (typeof body.date !== "string" || Number.isNaN(Date.parse(body.date))) {
        throw new AppError(400, "date must be a valid ISO date string");
      }
      payload.date = body.date;
    }
    if ("location" in body) {
      if (typeof body.location !== "string" || body.location.trim() === "") {
        throw new AppError(400, "location must be a non-empty string");
      }
      payload.location = body.location.trim();
    }
    if ("total_seats" in body) {
      if (typeof body.total_seats !== "number" || !Number.isInteger(body.total_seats) || body.total_seats <= 0) {
        throw new AppError(400, "total_seats must be a positive integer");
      }
      payload.total_seats = body.total_seats;
    }
    if ("price" in body) {
      const numericPrice = typeof body.price === "number" || typeof body.price === "string" ? Number(body.price) : NaN;
      if (Number.isNaN(numericPrice) || numericPrice < 0) {
        throw new AppError(400, "price must be a non-negative number");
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
      message: "Event updated successfully",
      data: updatedEvent
    });
  } catch (error) {
    next(error);
  }
};
var deleteEvent2 = async (req, res, next) => {
  try {
    const idParam = req.params.id;
    const eventId = Number(idParam);
    if (typeof idParam !== "string" || !/^\d+$/.test(idParam) || !Number.isInteger(eventId) || eventId <= 0) {
      throw new AppError(400, "Invalid event ID");
    }
    const user = req.user;
    if (!user || !user.id) {
      throw new AppError(401, "Unauthorized");
    }
    await EventService.deleteEvent(eventId, Number(user.id));
    res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data: null
    });
  } catch (error) {
    next(error);
  }
};
var EventController = {
  getAllEvents: getAllEvents2,
  getEventById: getEventById2,
  updateEvent: updateEvent2,
  deleteEvent: deleteEvent2
};

// src/modules/event/event.route.ts
var router2 = Router2();
router2.post("/", authenticate, authorizeRoles("organizer"), createEvent);
router2.get("/", EventController.getAllEvents);
router2.get("/:id", EventController.getEventById);
router2.patch("/:id", authenticate, authorizeRoles("organizer"), EventController.updateEvent);
router2.delete("/:id", authenticate, authorizeRoles("organizer"), EventController.deleteEvent);
var event_route_default = router2;

// src/modules/booking/booking.route.ts
import { Router as Router3 } from "express";

// src/modules/booking/booking.service.ts
var createBooking = async (attendeeId, payload) => {
  const { event_id, tickets_booked } = payload;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const eventResult = await client.query(
      `
        SELECT id, organizer_id, date, available_seats, price
        FROM events
        WHERE id = $1
        FOR UPDATE
      `,
      [event_id]
    );
    if (eventResult.rowCount === 0) {
      throw new AppError(404, "Event not found");
    }
    const event = eventResult.rows[0];
    if (event.organizer_id === attendeeId) {
      throw new AppError(403, "Organizers cannot book their own events");
    }
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }
    if (event.available_seats < tickets_booked) {
      throw new AppError(400, "Sold out or insufficient seats available");
    }
    const unitPriceCents = Math.round(Number(event.price) * 100);
    const totalPrice = (unitPriceCents * tickets_booked / 100).toFixed(2);
    await client.query(
      `
        UPDATE events
        SET available_seats = available_seats - $1,
            updated_at = NOW()
        WHERE id = $2
      `,
      [tickets_booked, event_id]
    );
    const bookingResult = await client.query(
      `
        INSERT INTO bookings (
          event_id,
          attendee_id,
          tickets_booked,
          total_price,
          status
        )
        VALUES ($1, $2, $3, $4, 'confirmed')
        RETURNING *
      `,
      [event_id, attendeeId, tickets_booked, totalPrice]
    );
    await client.query("COMMIT");
    return bookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var getUserBookings = async (userId) => {
  const query = `
      SELECT
        b.id,
        json_build_object(
          'id', e.id,
          'title', e.title,
          'date', e.date,
          'location', e.location
        ) AS event,
        b.tickets_booked,
        b.total_price,
        b.status,
        b.created_at
      FROM bookings b
      INNER JOIN events e ON b.event_id = e.id
      WHERE b.attendee_id = $1
      ORDER BY b.created_at DESC
    `;
  const result = await pool.query(query, [userId]);
  return result.rows;
};
var cancelBooking = async (bookingId, userId) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const bookingResult = await client.query(
      `
          SELECT
            b.id,
            b.event_id,
            b.attendee_id,
            b.tickets_booked,
            b.total_price,
            b.status,
            b.created_at,
            b.updated_at,
            e.date AS event_date
          FROM bookings b
          INNER JOIN events e ON b.event_id = e.id
          WHERE b.id = $1
          FOR UPDATE OF b, e
        `,
      [bookingId]
    );
    if (bookingResult.rowCount === 0) {
      throw new AppError(404, "Booking not found");
    }
    const booking = bookingResult.rows[0];
    if (booking.attendee_id !== userId) {
      throw new AppError(403, "You are not allowed to cancel this booking");
    }
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }
    if (new Date(booking.event_date).getTime() <= Date.now()) {
      throw new AppError(
        400,
        "Cannot cancel booking because the event has already passed"
      );
    }
    await client.query(
      `
          UPDATE events
          SET available_seats = available_seats + $1,
              updated_at = NOW()
          WHERE id = $2
        `,
      [booking.tickets_booked, booking.event_id]
    );
    const updatedBookingResult = await client.query(
      `
          UPDATE bookings
          SET status = 'cancelled',
              updated_at = NOW()
          WHERE id = $1
          RETURNING *
        `,
      [bookingId]
    );
    await client.query("COMMIT");
    return updatedBookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var BookingService = {
  createBooking,
  getUserBookings,
  cancelBooking
};

// src/modules/booking/booking.controller.ts
var createBooking2 = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user || !user.id) {
      throw new AppError(401, "Unauthorized");
    }
    const { event_id, tickets_booked } = req.body ?? {};
    if (typeof event_id !== "number" || !Number.isInteger(event_id) || event_id <= 0) {
      throw new AppError(400, "event_id must be a positive integer");
    }
    if (typeof tickets_booked !== "number" || !Number.isInteger(tickets_booked) || tickets_booked <= 0) {
      throw new AppError(400, "tickets_booked must be a positive integer");
    }
    const booking = await BookingService.createBooking(Number(user.id), {
      event_id,
      tickets_booked
    });
    res.status(201).json({
      success: true,
      message: "Tickets booked successfully",
      data: booking
    });
  } catch (error) {
    next(error);
  }
};
var getUserBookings2 = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user || !user.id) {
      throw new AppError(401, "Unauthorized");
    }
    const bookings = await BookingService.getUserBookings(Number(user.id));
    res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: bookings
    });
  } catch (error) {
    next(error);
  }
};
var cancelBooking2 = async (req, res, next) => {
  try {
    const idParam = req.params.id;
    const bookingId = Number(idParam);
    if (typeof idParam !== "string" || !/^\d+$/.test(idParam) || !Number.isInteger(bookingId) || bookingId <= 0) {
      throw new AppError(400, "Invalid booking ID");
    }
    const user = req.user;
    if (!user || !user.id) {
      throw new AppError(401, "Unauthorized");
    }
    const cancelledBooking = await BookingService.cancelBooking(
      bookingId,
      Number(user.id)
    );
    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: cancelledBooking
    });
  } catch (error) {
    next(error);
  }
};
var BookingController = {
  createBooking: createBooking2,
  getUserBookings: getUserBookings2,
  cancelBooking: cancelBooking2
};

// src/modules/booking/booking.route.ts
var router3 = Router3();
router3.post("/", authenticate, authorizeRoles("attendee", "organizer"), BookingController.createBooking);
router3.get("/", authenticate, BookingController.getUserBookings);
router3.patch("/:id/cancel", authenticate, BookingController.cancelBooking);
var BookingRoutes = router3;

// src/app.ts
var app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get("/", (req, res) => {
  res.status(200).json({ success: true, message: "Server is running" });
});
app.use("/api/v1/auth", auth_route_default);
app.use("/api/v1/events", event_route_default);
app.use("/api/v1/bookings", BookingRoutes);
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
});
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error"
  });
});
var app_default = app;

// src/server.ts
var main = async () => {
  try {
    const time = await pool.query(`SELECT NOW()`);
    console.log("Database connected successfully on :", time.rows[0].now);
    app_default.listen(env_default.prot, () => {
      console.log(`App listening on port : ${env_default.prot}`);
    });
  } catch (error) {
    console.error("Failed to start server", error);
  }
};
main();
//# sourceMappingURL=server.js.map