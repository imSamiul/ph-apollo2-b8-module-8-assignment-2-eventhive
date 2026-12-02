
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    

// src/app.ts
import cors from "cors";
import express3 from "express";

// src/config/index.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({
  path: path.join(process.cwd(), ".env")
});
var config = {
  port: process.env.PORT || 3e3,
  allowedOrigins: process.env.ALLOW_ORIGINS,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiration: process.env.JWT_EXPIRES_IN
};
var config_default = config;

// src/config/cors.ts
var rawOrigins = config_default.allowedOrigins || "";
var allowedOrigins = rawOrigins.split(",").map((origin) => origin.trim().replace(/\/$/, "")).filter(Boolean);
var corsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    const normalizedOrigin = origin.replace(/\/$/, "");
    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  maxAge: 86400
};

// src/middleware/error.middleware.ts
import { ZodError } from "zod";

// src/utils/sendResponse.ts
function sendResponse(res, payload) {
  const responseBody = {
    success: payload.success,
    message: payload.message
  };
  if (payload.data !== void 0) {
    responseBody.data = payload.data;
  }
  if (payload.meta !== void 0) {
    responseBody.meta = payload.meta;
  }
  if (payload.errors !== void 0) {
    responseBody.errors = payload.errors;
  }
  return res.status(payload.statusCode).json(responseBody);
}

// src/middleware/error.middleware.ts
function globalErrorHandler(err, req, res, next) {
  if (err.code === "23505") {
    console.warn(
      `[409] ${req.method} ${req.originalUrl}: ${err.detail || err.message}`
    );
    return sendResponse(res, {
      statusCode: 409,
      success: false,
      message: "Resource already exists (duplicate value)"
    });
  }
  if (err.code === "22P02") {
    console.warn(
      `[400] ${req.method} ${req.originalUrl}: ${err.detail || err.message}`
    );
    return sendResponse(res, {
      statusCode: 400,
      success: false,
      message: "Invalid ID format"
    });
  }
  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message
    }));
    return sendResponse(res, {
      statusCode: 400,
      success: false,
      message: "Validation Error",
      errors
    });
  }
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return sendResponse(res, {
      statusCode: 401,
      success: false,
      message: "Invalid or expired token"
    });
  }
  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    console.error("Server Error:", err);
  } else {
    console.warn(
      `[${statusCode}] ${req.method} ${req.originalUrl}: ${err.message}`
    );
  }
  return sendResponse(res, {
    statusCode,
    success: false,
    message: statusCode >= 500 ? "Internal Server Error" : err.message || "Something went wrong"
  });
}

// src/middleware/logger.middleware.ts
var requestLogger = (req, res, next) => {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const end = process.hrtime.bigint();
    const durationMs = Number(end - start) / 1e6;
    const timestamp = (/* @__PURE__ */ new Date()).toISOString();
    const logMessage = `[${timestamp}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs.toFixed(2)}ms`;
    console.log(logMessage);
  });
  next();
};

// src/modules/auth/auth.routes.ts
import express from "express";

// src/middleware/validate.middleware.ts
function validateRequest(schema) {
  return async (req, res, next) => {
    try {
      req.body = await schema.parseAsync(req.body ?? {});
      next();
    } catch (error) {
      next(error);
    }
  };
}
function validateParams(schema) {
  return async (req, res, next) => {
    try {
      await schema.parseAsync(req.params);
      next();
    } catch (error) {
      next(error);
    }
  };
}

// src/modules/auth/auth.service.ts
import bcrypt from "bcrypt";

// src/errors/AppError.ts
var AppError = class extends Error {
  statusCode;
  errors;
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    if (errors !== void 0) {
      this.errors = errors;
    }
    Error.captureStackTrace(this, this.constructor);
  }
};

// src/utils/jwt.ts
import jwt from "jsonwebtoken";
function getJwtSecret(secret, expiration) {
  if (!secret) {
    throw new Error("JWT secret is not defined in the environment variables.");
  }
  if (!expiration) {
    throw new Error(
      "JWT expiration is not defined in the environment variables."
    );
  }
  return {
    jwtSecret: secret,
    jwtExpiration: expiration
  };
}
var { jwtSecret, jwtExpiration } = getJwtSecret(
  config_default.jwtSecret,
  config_default.jwtExpiration
);
function createToken(payload, secret, expiresIn) {
  const options = {
    expiresIn,
    algorithm: "HS256"
  };
  return jwt.sign(payload, secret, options);
}
function decodeToken(token, secret) {
  const decode = jwt.verify(token, secret, {
    algorithms: ["HS256"]
  });
  if (typeof decode === "string") {
    throw new AppError(401, "Invalid token payload");
  }
  return decode;
}
function generateToken(payload) {
  return createToken(payload, jwtSecret, jwtExpiration);
}
function verifyToken(token) {
  const decoded = decodeToken(token, jwtSecret);
  if (!decoded.id || !decoded.role) {
    throw new AppError(401, "Invalid token payload");
  }
  return decoded;
}

// src/db/index.ts
import { Pool } from "pg";
if (!config_default.databaseUrl) {
  throw new Error("DATABASE_URL is not defined in environment variables");
}
var pool = new Pool({
  connectionString: config_default.databaseUrl
});
pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL idle client error:", err.message);
});
var initDB = async () => {
  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer')),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS events (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      category VARCHAR(100) NOT NULL,
      date TIMESTAMPTZ NOT NULL,
      location VARCHAR(255) NOT NULL,
      total_seats INT NOT NULL CHECK (total_seats > 0),
      available_seats INT NOT NULL CHECK (available_seats >= 0 AND available_seats <= total_seats),
      price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
      organizer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS bookings (
      id SERIAL PRIMARY KEY,
      event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      attendee_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tickets_booked INT NOT NULL CHECK (tickets_booked > 0),
      total_price NUMERIC(10, 2) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )`);
    console.log("Database connected and tables are ready");
  } catch (error) {
    console.error("Failed to initialize database:", error);
    throw error;
  }
};

// src/modules/users/user.repository.ts
async function createUser(data) {
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [data.name, data.email, data.password, data.role ?? "attendee"]
  );
  return result.rows[0];
}
async function findByEmail(email) {
  const result = await pool.query(
    `SELECT id, name, email, password, role, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email]
  );
  return result.rows[0];
}
var userRepository = {
  createUser,
  findByEmail
};

// src/modules/auth/auth.service.ts
async function createUserInDB(user) {
  const hashedPassword = await bcrypt.hash(user.password, 10);
  const role = user.role ?? "attendee";
  return userRepository.createUser({
    name: user.name,
    email: user.email,
    password: hashedPassword,
    role
  });
}
async function loginUserInDB({
  email,
  password
}) {
  const user = await userRepository.findByEmail(email);
  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }
  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new AppError(401, "Invalid email or password");
  }
  const token = generateToken({ id: user.id, role: user.role });
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    },
    token
  };
}
var authService = {
  createUserInDB,
  loginUserInDB
};

// src/modules/auth/auth.controller.ts
async function signup(req, res) {
  const user = await authService.createUserInDB(req.body);
  return sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "User registered successfully",
    data: user
  });
}
async function login(req, res) {
  const { user, token } = await authService.loginUserInDB(req.body);
  return sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Login successful",
    data: { user, token }
  });
}
var authController = {
  signup,
  login
};

// src/modules/auth/auth.validation.ts
import { z } from "zod";

// src/types/user.types.ts
var USER_ROLES = ["attendee", "organizer"];

// src/modules/auth/auth.validation.ts
var emailSchema = z.string({ error: "Email is required" }).trim().toLowerCase().pipe(z.email("Invalid email format"));
var signupSchema = z.object({
  name: z.string({ error: "Name is required" }).trim().min(1, "Name cannot be empty").max(255, "Name is too long"),
  email: emailSchema,
  password: z.string({ error: "Password is required" }).min(6, "Password must be at least 6 characters"),
  role: z.enum(USER_ROLES, {
    error: "Role must be either 'attendee' or 'organizer'"
  }).default("attendee")
});
var loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: "Password is required" }).min(1, "Password is required")
});

// src/modules/auth/auth.routes.ts
var router = express.Router();
router.post("/signup", validateRequest(signupSchema), authController.signup);
router.post("/login", validateRequest(loginSchema), authController.login);
var authRoutes = router;

// src/modules/bookings/booking.routes.ts
import { Router as Router2 } from "express";

// src/middleware/auth.middleware.ts
import jwt2 from "jsonwebtoken";
async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization?.trim();
    if (!authHeader) {
      return next(new AppError(401, "Authentication required: Missing token"));
    }
    const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : authHeader;
    if (!token) {
      return next(new AppError(401, "Authentication required: Missing token"));
    }
    const decoded = verifyToken(token);
    req.user = {
      id: decoded.id,
      role: decoded.role
    };
    next();
  } catch (error) {
    if (error instanceof jwt2.TokenExpiredError) {
      return next(new AppError(401, "Session expired. Please log in again."));
    } else if (error instanceof jwt2.JsonWebTokenError) {
      return next(new AppError(401, "Invalid authentication token"));
    }
    next(error);
  }
}

// src/middleware/authorize.middleware.ts
function authorizeMiddleware(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(
        new AppError(401, "Authentication required: User not logged in")
      );
    }
    if (allowedRoles.includes(req.user.role)) {
      return next();
    }
    return next(
      new AppError(403, "You don't have permission to perform this action")
    );
  };
}

// src/utils/common.validation.ts
import { z as z2 } from "zod";
var idParamSchema = z2.object({
  id: z2.coerce.number({ error: "ID must be a valid number" }).int("ID must be an integer").positive("ID must be a positive integer").max(2147483647, "ID is out of range")
});

// src/modules/events/event.repository.ts
async function createEvent(data) {
  const result = await pool.query(
    `INSERT INTO events (
       title, description, category, date, location,
       total_seats, available_seats, price, organizer_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      data.title,
      data.description,
      data.category,
      data.date,
      data.location,
      data.total_seats,
      data.total_seats,
      // available_seats initialized equal to total_seats
      data.price,
      data.organizer_id
    ]
  );
  return result.rows[0];
}
async function getAllEvents(search) {
  if (search) {
    const result2 = await pool.query(
      `SELECT * FROM events
      WHERE title ILIKE $1 OR description ILIKE $1 ORDER BY created_at DESC`,
      [`%${search}%`]
    );
    return result2.rows;
  }
  const result = await pool.query(
    "SELECT * FROM events ORDER BY created_at DESC"
  );
  return result.rows;
}
async function getEventById(id) {
  const result = await pool.query(
    `SELECT e.*, u.id AS organizer_id, u.name AS organizer_name, u.email AS organizer_email
     FROM events e
     JOIN users u ON e.organizer_id = u.id
     WHERE e.id = $1`,
    [id]
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  const { organizer_name, organizer_email, ...eventData } = row;
  return {
    ...eventData,
    organizer: {
      id: eventData.organizer_id,
      name: organizer_name,
      email: organizer_email
    }
  };
}
async function updateEventById(id, payload) {
  const result = await pool.query(
    `UPDATE events
     SET
     title= COALESCE($1, title),
      description = COALESCE($2, description),
      category= COALESCE($3, category),
      date = COALESCE($4, date),
      location = COALESCE($5, location),
      total_seats = COALESCE($6, total_seats),
      available_seats = COALESCE($7, available_seats),
      price= COALESCE($8, price),
      updated_at = NOW()
      WHERE id = $9
      RETURNING *`,
    [
      payload.title ?? null,
      payload.description ?? null,
      payload.category ?? null,
      payload.date ?? null,
      payload.location ?? null,
      payload.total_seats ?? null,
      payload.available_seats ?? null,
      payload.price ?? null,
      id
    ]
  );
  return result.rows[0] ?? null;
}
async function deleteEventById(id) {
  const result = await pool.query("DELETE FROM events WHERE id = $1", [id]);
  return (result.rowCount ?? 0) > 0;
}
var eventRepository = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEventById,
  deleteEventById
};

// src/modules/bookings/booking.repository.ts
async function getConfirmedTicketsCountByEventId(eventId) {
  const result = await pool.query(
    `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return result.rows[0].sold;
}
async function createTicketBooking(payload) {
  const result = await pool.query(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      payload.event_id,
      payload.attendee_id,
      payload.tickets_booked,
      payload.total_price
    ]
  );
  return result.rows[0];
}
async function getBookingsByUserId(userId) {
  const result = await pool.query(
    `SELECT
       b.id,
       b.tickets_booked,
       b.total_price,
       b.status,
       b.created_at,
       e.id AS event_id,
       e.title AS event_title,
       e.date AS event_date,
       e.location AS event_location
     FROM bookings b
     JOIN events e ON b.event_id = e.id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [userId]
  );
  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at
  }));
}
async function getBookingById(bookingId) {
  const result = await pool.query(`SELECT * FROM bookings WHERE id = $1`, [
    bookingId
  ]);
  return result.rows[0];
}
async function cancelBooking(bookingId) {
  const result = await pool.query(
    `UPDATE bookings
     SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [bookingId]
  );
  return result.rows[0];
}
var bookingRepository = {
  getConfirmedTicketsCountByEventId,
  createTicketBooking,
  getBookingsByUserId,
  getBookingById,
  cancelBooking
};

// src/modules/bookings/booking.service.ts
async function createBookingInDB(payload) {
  const existingEvent = await eventRepository.getEventById(payload.event_id);
  if (!existingEvent) {
    throw new AppError(404, "Event not found");
  }
  if (existingEvent.organizer_id === payload.attendee_id) {
    throw new AppError(
      403,
      "Organizers cannot book tickets for their own events"
    );
  }
  if (new Date(existingEvent.date).getTime() <= Date.now()) {
    throw new AppError(400, "Cannot book tickets for past events");
  }
  if (existingEvent.available_seats < payload.tickets_booked) {
    throw new AppError(400, "Insufficient available seats for this event");
  }
  const totalPrice = Number(
    (Number(existingEvent.price) * payload.tickets_booked).toFixed(2)
  );
  const newAvailableSeats = existingEvent.available_seats - payload.tickets_booked;
  await eventRepository.updateEventById(payload.event_id, {
    available_seats: newAvailableSeats
  });
  return bookingRepository.createTicketBooking({
    event_id: payload.event_id,
    attendee_id: payload.attendee_id,
    tickets_booked: payload.tickets_booked,
    total_price: totalPrice
  });
}
async function getBookingsByUserIdFromDB(userId) {
  return bookingRepository.getBookingsByUserId(userId);
}
async function cancelBookingFromDB(userId, bookingId) {
  const bookingDetails = await bookingRepository.getBookingById(bookingId);
  if (!bookingDetails) {
    throw new AppError(404, "Booking not found");
  }
  if (bookingDetails.attendee_id !== userId) {
    throw new AppError(403, "You are not authorized to cancel this booking");
  }
  if (bookingDetails.status === "cancelled") {
    throw new AppError(409, "Booking is already cancelled");
  }
  const event = await eventRepository.getEventById(bookingDetails.event_id);
  if (!event) {
    throw new AppError(404, "Event not found");
  }
  if (new Date(event.date).getTime() <= Date.now()) {
    throw new AppError(400, "Cannot cancel booking for past events");
  }
  await eventRepository.updateEventById(bookingDetails.event_id, {
    available_seats: event.available_seats + bookingDetails.tickets_booked
  });
  return bookingRepository.cancelBooking(bookingDetails.id);
}
var bookingService = {
  createBookingInDB,
  getBookingsByUserIdFromDB,
  cancelBookingFromDB
};

// src/modules/bookings/booking.controller.ts
async function bookEventTicket(req, res, next) {
  try {
    const booking = await bookingService.createBookingInDB({
      event_id: req.body.event_id,
      attendee_id: req.user.id,
      tickets_booked: req.body.tickets_booked
    });
    return sendResponse(res, {
      success: true,
      statusCode: 201,
      message: "Tickets booked successfully",
      data: booking
    });
  } catch (error) {
    next(error);
  }
}
async function getBookingsByUserId2(req, res, next) {
  try {
    const bookings = await bookingService.getBookingsByUserIdFromDB(
      req.user.id
    );
    return sendResponse(res, {
      success: true,
      statusCode: 200,
      message: "Bookings retrieved successfully",
      data: bookings
    });
  } catch (error) {
    next(error);
  }
}
async function cancelBooking2(req, res, next) {
  try {
    const booking = await bookingService.cancelBookingFromDB(
      req.user.id,
      Number(req.params.id)
    );
    return sendResponse(res, {
      success: true,
      statusCode: 200,
      message: "Booking cancelled successfully",
      data: booking
    });
  } catch (error) {
    next(error);
  }
}
var bookingController = {
  bookEventTicket,
  getBookingsByUserId: getBookingsByUserId2,
  cancelBooking: cancelBooking2
};

// src/modules/bookings/booking.validation.ts
import { z as z3 } from "zod";
var bookEventTicketSchema = z3.object({
  event_id: z3.number({ error: "Event ID must be a number" }).int("Event ID must be an integer").positive("Event ID must be a positive integer").max(2147483647, "Event ID is out of range"),
  tickets_booked: z3.number({ error: "Tickets booked must be a number" }).int("Tickets booked must be an integer").min(1, "Must be at least 1").max(2147483647, "Tickets booked exceeds maximum allowed limit")
});

// src/modules/bookings/booking.routes.ts
var router2 = Router2();
router2.post(
  "/",
  authMiddleware,
  authorizeMiddleware("attendee", "organizer"),
  validateRequest(bookEventTicketSchema),
  bookingController.bookEventTicket
);
router2.get("/", authMiddleware, bookingController.getBookingsByUserId);
router2.patch(
  "/:id/cancel",
  authMiddleware,
  authorizeMiddleware("organizer", "attendee"),
  validateParams(idParamSchema),
  bookingController.cancelBooking
);
var bookingRoutes = router2;

// src/modules/events/event.routes.ts
import express2 from "express";

// src/modules/events/event.service.ts
async function createEventInDB(data, organizerId) {
  return eventRepository.createEvent({ ...data, organizer_id: organizerId });
}
async function getAllEventsFromDB(search) {
  return eventRepository.getAllEvents(search);
}
async function getEventByIdFromDB(id) {
  const event = await eventRepository.getEventById(id);
  if (!event) {
    throw new AppError(404, "Event not found");
  }
  return event;
}
async function updateEventInDB(eventId, organizerId, updatePayload) {
  const existingEvent = await eventRepository.getEventById(eventId);
  if (!existingEvent) {
    throw new AppError(404, "Event not found");
  }
  if (existingEvent.organizer_id !== organizerId) {
    throw new AppError(403, "You are not authorized to update this event");
  }
  const dataToUpdate = { ...updatePayload };
  if (updatePayload.total_seats !== void 0) {
    const sold = await bookingRepository.getConfirmedTicketsCountByEventId(eventId);
    if (updatePayload.total_seats < sold) {
      throw new AppError(
        400,
        `Total seats cannot be less than already sold tickets (${sold})`
      );
    }
    dataToUpdate.available_seats = updatePayload.total_seats - sold;
  }
  const updatedEvent = await eventRepository.updateEventById(
    eventId,
    dataToUpdate
  );
  if (!updatedEvent) {
    throw new AppError(500, "Failed to update event");
  }
  return updatedEvent;
}
async function deleteEventFromDB(eventId, organizerId) {
  const existingEvent = await eventRepository.getEventById(eventId);
  if (!existingEvent) {
    throw new AppError(404, "Event not found");
  }
  if (existingEvent.organizer_id !== organizerId) {
    throw new AppError(403, "You are not authorized to delete this event");
  }
  const confirmedTickets = await bookingRepository.getConfirmedTicketsCountByEventId(eventId);
  if (confirmedTickets > 0) {
    throw new AppError(
      400,
      `Cannot delete event with confirmed bookings (${confirmedTickets} tickets sold)`
    );
  }
  await eventRepository.deleteEventById(eventId);
}
var eventService = {
  createEventInDB,
  getAllEventsFromDB,
  getEventByIdFromDB,
  updateEventInDB,
  deleteEventFromDB
};

// src/modules/events/event.controller.ts
async function createEvent2(req, res, next) {
  try {
    const newEvent = await eventService.createEventInDB(req.body, req.user.id);
    return sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Event created successfully",
      data: newEvent
    });
  } catch (error) {
    next(error);
  }
}
async function getAllEvents2(req, res, next) {
  try {
    const rawSearch = req.query.search;
    const search = typeof rawSearch === "string" && rawSearch.trim() !== "" ? rawSearch.trim() : void 0;
    const events = await eventService.getAllEventsFromDB(search);
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Events retrieved successfully",
      data: events
    });
  } catch (error) {
    next(error);
  }
}
async function getEventById2(req, res, next) {
  try {
    const id = Number(req.params.id);
    const event = await eventService.getEventByIdFromDB(id);
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Event retrieved successfully",
      data: event
    });
  } catch (error) {
    next(error);
  }
}
async function updateEvent(req, res, next) {
  try {
    const id = Number(req.params.id);
    const organizerId = req.user.id;
    const updatedEvent = await eventService.updateEventInDB(
      id,
      organizerId,
      req.body
    );
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Event updated successfully",
      data: updatedEvent
    });
  } catch (error) {
    next(error);
  }
}
async function deleteEvent(req, res, next) {
  try {
    const id = Number(req.params.id);
    const organizerId = req.user.id;
    await eventService.deleteEventFromDB(id, organizerId);
    return sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Event deleted successfully",
      data: null
    });
  } catch (error) {
    next(error);
  }
}
var eventController = {
  createEvent: createEvent2,
  getAllEvents: getAllEvents2,
  getEventById: getEventById2,
  updateEvent,
  deleteEvent
};

// src/modules/events/event.validation.ts
import { z as z4 } from "zod";
var eventSchema = z4.object({
  title: z4.string({ error: "Title is required" }).trim().min(1, "Title cannot be empty").max(255, "Title is too long"),
  description: z4.string({ error: "Description is required" }).trim().min(1, "Description cannot be empty").max(1e3, "Description is too long"),
  category: z4.string({ error: "Category is required" }).trim().min(1, "Category cannot be empty").max(100, "Category is too long"),
  date: z4.string({ error: "Date is required" }).refine((date) => !isNaN(Date.parse(date)), {
    message: "Invalid date format"
  }),
  location: z4.string({ error: "Location is required" }).trim().min(1, "Location cannot be empty").max(255, "Location is too long"),
  total_seats: z4.number({ error: "Total seats must be a number" }).int("Total seats must be an integer").positive("Total seats must be a positive number").max(2147483647, "Total seats exceeds maximum allowed limit"),
  price: z4.number({ error: "Price must be a number" }).nonnegative("Price must be a non-negative number").max(9999999999e-2, "Price exceeds maximum allowed limit").refine((val) => Number(val.toFixed(2)) === val, {
    message: "Price can have at most 2 decimal places"
  })
});
var updateEventSchema = eventSchema.partial().refine((data) => Object.values(data).some((value) => value !== void 0), {
  message: "At least one field must be provided for update"
});

// src/modules/events/event.routes.ts
var router3 = express2.Router();
router3.post(
  "/",
  authMiddleware,
  authorizeMiddleware("organizer"),
  validateRequest(eventSchema),
  eventController.createEvent
);
router3.get("/", eventController.getAllEvents);
router3.get("/:id", validateParams(idParamSchema), eventController.getEventById);
router3.patch(
  "/:id",
  authMiddleware,
  authorizeMiddleware("organizer"),
  validateParams(idParamSchema),
  validateRequest(updateEventSchema),
  eventController.updateEvent
);
router3.delete(
  "/:id",
  authMiddleware,
  authorizeMiddleware("organizer"),
  validateParams(idParamSchema),
  eventController.deleteEvent
);
var eventRoutes = router3;

// src/app.ts
var app = express3();
app.use(cors(corsOptions));
app.use(express3.json());
app.use(requestLogger);
app.get("/health", (req, res) => {
  res.status(200).json({ status: "OK", message: "Server is healthy" });
});
var moduleRoutes = [
  { path: "/auth", route: authRoutes },
  { path: "/events", route: eventRoutes },
  { path: "/bookings", route: bookingRoutes }
];
moduleRoutes.forEach((r) => {
  app.use(`/api/v1${r.path}`, r.route);
});
app.use((req, res) => {
  return sendResponse(res, {
    statusCode: 404,
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
});
app.use(globalErrorHandler);
var app_default = app;

// src/index.ts
var server;
var dbInitPromise = null;
var ensureDB = () => {
  if (!dbInitPromise) {
    dbInitPromise = initDB().catch((error) => {
      dbInitPromise = null;
      throw error;
    });
  }
  return dbInitPromise;
};
var main = async () => {
  try {
    await ensureDB();
    server = app_default.listen(config_default.port, () => {
      console.log(`Server application is running on port ${config_default.port}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};
var shutdown = async (signal) => {
  console.log(`${signal} received. Closing server...`);
  if (server) {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  } else {
    await pool.end();
    process.exit(0);
  }
};
if (!process.env.VERCEL) {
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  main();
}
async function handler(req, res) {
  await ensureDB();
  return app_default(req, res);
}
export {
  handler as default
};
//# sourceMappingURL=index.js.map