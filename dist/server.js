"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/server.ts
var server_exports = {};
__export(server_exports, {
  default: () => handler
});
module.exports = __toCommonJS(server_exports);

// src/app.ts
var import_express4 = __toESM(require("express"));

// src/utils/AppError.ts
var AppError = class extends Error {
  statusCode;
  errors;
  constructor(statusCode, message, errors) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
};

// src/middleware/error.middleware.ts
var PG_ERROR_MAP = {
  "23505": { statusCode: 409, message: "Resource already exists" },
  "23503": { statusCode: 400, message: "Referenced resource does not exist" },
  "23514": { statusCode: 400, message: "Value violates a database constraint" },
  "22003": { statusCode: 400, message: "Numeric value is out of range" },
  "22P02": { statusCode: 400, message: "Invalid input value" }
};
function toHttpError(error) {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      message: error.message,
      errors: error.errors
    };
  }
  if (typeof error === "object" && error !== null) {
    const { type, code, constraint } = error;
    if (type === "entity.parse.failed") {
      return { statusCode: 400, message: "Malformed JSON in request body" };
    }
    if (typeof code === "string") {
      if (code === "23505" && constraint === "users_email_key") {
        return { statusCode: 409, message: "Email is already registered" };
      }
      const mapped = PG_ERROR_MAP[code];
      if (mapped) return mapped;
    }
  }
  return { statusCode: 500, message: "Internal Server Error" };
}
var notFoundHandler = (_req, _res, next) => {
  next(new AppError(404, "Route not found"));
};
var errorHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const { statusCode, message, errors } = toHttpError(error);
  if (statusCode >= 500) {
    console.error(error);
  }
  res.status(statusCode).json({
    success: false,
    message,
    ...errors && { errors }
  });
};

// src/modules/auth/auth.route.ts
var import_express = require("express");

// src/middleware/validate.middleware.ts
function friendlyMessage(issue) {
  switch (issue.code) {
    case "invalid_type":
      return issue.input === void 0 ? "Required" : `Must be of type ${issue.expected}`;
    case "too_small":
      if (issue.origin === "string") {
        return issue.minimum === 1 ? "Cannot be empty" : `Must be at least ${issue.minimum} characters`;
      }
      return `Must be at least ${issue.minimum}`;
    case "too_big":
      return issue.origin === "string" ? `Must be at most ${issue.maximum} characters` : `Must be at most ${issue.maximum}`;
    default:
      return void 0;
  }
}
function toErrorDetail(issue) {
  return {
    field: issue.path.map(String).join(".") || "body",
    message: issue.message
  };
}
function runSchema(schema2, data, errors) {
  const result = schema2.safeParse(data, { error: friendlyMessage });
  if (result.success) return result.data;
  errors.push(...result.error.issues.map(toErrorDetail));
  return void 0;
}
var validate = (schemas) => (req, _res, next) => {
  const errors = [];
  if (schemas.params) runSchema(schemas.params, req.params, errors);
  if (schemas.query) runSchema(schemas.query, req.query, errors);
  let cleanBody;
  if (schemas.body) {
    cleanBody = runSchema(schemas.body, req.body ?? {}, errors);
  }
  if (errors.length > 0) {
    next(new AppError(400, "Validation Error", errors));
    return;
  }
  if (schemas.body) req.body = cleanBody;
  next();
};

// src/utils/response.ts
function sendSuccess(res, statusCode, message, data) {
  res.status(statusCode).json({ success: true, message, data });
}

// src/modules/auth/auth.service.ts
var import_bcrypt = __toESM(require("bcrypt"));
var import_jsonwebtoken = __toESM(require("jsonwebtoken"));

// src/config/env.ts
var import_dotenv = __toESM(require("dotenv"));
import_dotenv.default.config({ quiet: true });
function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} env var is missing`);
  }
  return value;
}
var env = {
  port: Number(process.env.PORT) || 3e3,
  databaseUrl: requireEnv("DATABASE_URL"),
  jwtSecret: requireEnv("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d"
};

// src/config/db.ts
var import_pg = require("pg");
var pool = new import_pg.Pool({
  connectionString: env.databaseUrl,
  statement_timeout: 3e4,
  connectionTimeoutMillis: 1e4
});
pool.on("error", (error) => {
  console.error("Unexpected database pool error:", error.message);
});
async function withTransaction(work) {
  const client = await pool.connect();
  let brokenConnection;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("ROLLBACK failed:", rollbackError);
      brokenConnection = rollbackError instanceof Error ? rollbackError : new Error(String(rollbackError));
    }
    throw error;
  } finally {
    client.release(brokenConnection);
  }
}

// src/modules/auth/auth.repository.ts
async function createUser(user) {
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [user.name, user.email, user.passwordHash, user.role]
  );
  return result.rows[0];
}
async function findUserByEmail(email2) {
  const result = await pool.query(
    `SELECT id, name, email, password, role
     FROM users
     WHERE email = $1`,
    [email2]
  );
  return result.rows[0];
}

// src/modules/auth/auth.service.ts
var SALT_ROUNDS = 10;
async function signup(input) {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new AppError(409, "Email is already registered");
  }
  const passwordHash = await import_bcrypt.default.hash(input.password, SALT_ROUNDS);
  return createUser({
    name: input.name,
    email: input.email,
    passwordHash,
    role: input.role
  });
}
async function login(input) {
  const user = await findUserByEmail(input.email);
  const passwordMatches = user !== void 0 && await import_bcrypt.default.compare(input.password, user.password);
  if (!user || !passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }
  const token = import_jsonwebtoken.default.sign({ id: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn
  });
  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  };
}

// src/modules/auth/auth.controller.ts
var signup2 = async (req, res) => {
  const user = await signup(req.body);
  sendSuccess(res, 201, "User registered successfully", user);
};
var login2 = async (req, res) => {
  const result = await login(req.body);
  sendSuccess(res, 200, "Login successful", result);
};

// src/modules/auth/auth.validation.ts
var import_zod = require("zod");
var email = import_zod.z.string().trim().toLowerCase().max(255).pipe(import_zod.z.email());
var signupSchema = import_zod.z.object({
  name: import_zod.z.string().trim().min(1).max(255),
  email,
  // bcrypt only uses the first 72 characters, so we cap it there.
  password: import_zod.z.string().min(6).max(72),
  role: import_zod.z.enum(["attendee", "organizer"], {
    error: "Role must be either attendee or organizer"
  }).default("attendee")
});
var loginSchema = import_zod.z.object({
  email,
  password: import_zod.z.string().min(1)
});

// src/modules/auth/auth.route.ts
var router = (0, import_express.Router)();
router.post("/signup", validate({ body: signupSchema }), signup2);
router.post("/login", validate({ body: loginSchema }), login2);
var auth_route_default = router;

// src/modules/event/event.route.ts
var import_express2 = require("express");

// src/middleware/auth.middleware.ts
var import_jsonwebtoken2 = __toESM(require("jsonwebtoken"));
function extractToken(header) {
  if (!header) return null;
  const parts = header.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  if (parts.length === 2 && parts[0].toLowerCase() === "bearer") return parts[1];
  return null;
}
function isAuthUser(payload) {
  if (typeof payload !== "object" || payload === null) return false;
  const { id, role } = payload;
  return Number.isInteger(id) && (role === "attendee" || role === "organizer");
}
var authenticate = (req, _res, next) => {
  const token = extractToken(req.headers.authorization);
  if (!token) {
    throw new AppError(401, "Authentication token is missing or malformed");
  }
  let payload;
  try {
    payload = import_jsonwebtoken2.default.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
  } catch (error) {
    throw new AppError(
      401,
      error instanceof import_jsonwebtoken2.default.TokenExpiredError ? "Token has expired" : "Invalid token"
    );
  }
  if (!isAuthUser(payload)) {
    throw new AppError(401, "Invalid token");
  }
  req.user = { id: payload.id, role: payload.role };
  next();
};
var authorize = (...allowedRoles) => (req, _res, next) => {
  if (!allowedRoles.includes(req.user.role)) {
    throw new AppError(
      403,
      "You do not have permission to perform this action"
    );
  }
  next();
};

// src/modules/event/event.repository.ts
var UPDATABLE_COLUMNS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price"
];
function escapeLike(text) {
  return text.replace(/[\\%_]/g, "\\$&");
}
async function createEvent(db, organizerId, data) {
  const result = await db.query(
    `INSERT INTO events
       (title, description, category, date, location,
        total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING *`,
    [
      data.title,
      data.description,
      data.category,
      data.date,
      data.location,
      data.total_seats,
      data.price,
      organizerId
    ]
  );
  return result.rows[0];
}
async function findAllEvents(search) {
  const pattern = search ? `%${escapeLike(search)}%` : null;
  const result = await pool.query(
    `SELECT * FROM events
     WHERE $1::text IS NULL OR title ILIKE $1 OR description ILIKE $1
     ORDER BY created_at DESC, id DESC`,
    [pattern]
  );
  return result.rows;
}
async function findEventByIdForUpdate(db, id) {
  const result = await db.query(
    "SELECT * FROM events WHERE id = $1 FOR UPDATE",
    [id]
  );
  return result.rows[0];
}
async function findEventWithOrganizerById(id) {
  const result = await pool.query(
    `SELECT e.*,
            json_build_object('id', u.id, 'name', u.name, 'email', u.email) AS organizer
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id]
  );
  return result.rows[0];
}
async function updateEvent(db, id, fields, availableSeats) {
  const assignments = [];
  const values = [];
  for (const column of UPDATABLE_COLUMNS) {
    if (fields[column] !== void 0) {
      values.push(fields[column]);
      assignments.push(`${column} = $${values.length}`);
    }
  }
  if (availableSeats !== void 0) {
    values.push(availableSeats);
    assignments.push(`available_seats = $${values.length}`);
  }
  assignments.push("updated_at = NOW()");
  values.push(id);
  const result = await db.query(
    `UPDATE events SET ${assignments.join(", ")}
     WHERE id = $${values.length}
     RETURNING *`,
    values
  );
  return result.rows[0];
}
async function deleteEvent(db, id) {
  await db.query("DELETE FROM events WHERE id = $1", [id]);
}
async function countSoldTickets(db, eventId) {
  const result = await db.query(
    `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return result.rows[0].sold;
}
async function changeAvailableSeats(db, eventId, change) {
  await db.query(
    `UPDATE events
     SET available_seats = available_seats + $1, updated_at = NOW()
     WHERE id = $2`,
    [change, eventId]
  );
}

// src/modules/event/event.service.ts
function createEvent2(organizerId, data) {
  return createEvent(pool, organizerId, data);
}
function getEvents(search) {
  return findAllEvents(search?.trim() || void 0);
}
async function getEventById(id) {
  const event = await findEventWithOrganizerById(id);
  if (!event) {
    throw new AppError(404, "Event not found");
  }
  return event;
}
function updateEvent2(eventId, userId, data) {
  return withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id !== userId) {
      throw new AppError(403, "You can only modify your own events");
    }
    let availableSeats;
    if (data.total_seats !== void 0) {
      const sold = await countSoldTickets(client, eventId);
      availableSeats = data.total_seats - sold;
      if (availableSeats < 0) {
        throw new AppError(
          400,
          `Total seats cannot be lower than the ${sold} tickets already sold`
        );
      }
    }
    return updateEvent(client, eventId, data, availableSeats);
  });
}
async function deleteEvent2(eventId, userId) {
  await withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id !== userId) {
      throw new AppError(403, "You can only delete your own events");
    }
    const sold = await countSoldTickets(client, eventId);
    if (sold > 0) {
      throw new AppError(
        400,
        "Cannot delete an event that has confirmed bookings"
      );
    }
    await deleteEvent(client, eventId);
  });
}

// src/modules/event/event.controller.ts
var createEvent3 = async (req, res) => {
  const event = await createEvent2(req.user.id, req.body);
  sendSuccess(res, 201, "Event created successfully", event);
};
var getEvents2 = async (req, res) => {
  const search = req.query.search;
  const events = await getEvents(search);
  sendSuccess(res, 200, "Events retrieved successfully", events);
};
var getEventById2 = async (req, res) => {
  const event = await getEventById(Number(req.params.id));
  sendSuccess(res, 200, "Event retrieved successfully", event);
};
var updateEvent3 = async (req, res) => {
  const event = await updateEvent2(
    Number(req.params.id),
    req.user.id,
    req.body
  );
  sendSuccess(res, 200, "Event updated successfully", event);
};
var deleteEvent3 = async (req, res) => {
  await deleteEvent2(Number(req.params.id), req.user.id);
  sendSuccess(res, 200, "Event deleted successfully", null);
};

// src/modules/event/event.validation.ts
var import_zod2 = require("zod");
var isoDate = import_zod2.z.union(
  [import_zod2.z.iso.datetime({ offset: true, local: true }), import_zod2.z.iso.date()],
  {
    error: (issue) => issue.input === void 0 ? "Required" : "Must be a valid ISO 8601 date"
  }
);
var createEventSchema = import_zod2.z.object({
  title: import_zod2.z.string().trim().min(1).max(255),
  description: import_zod2.z.string().trim().min(1),
  category: import_zod2.z.string().trim().min(1).max(100),
  date: isoDate,
  location: import_zod2.z.string().trim().min(1).max(255),
  total_seats: import_zod2.z.number().int().min(1).max(2147483647),
  price: import_zod2.z.number().min(0).max(9999999999e-2).multipleOf(0.01, { error: "Must have at most 2 decimal places" })
});
var updateEventSchema = createEventSchema.partial().refine((data) => Object.keys(data).length > 0, {
  error: "At least one field is required"
});
var idParamSchema = import_zod2.z.object({
  id: import_zod2.z.string().regex(/^[1-9]\d{0,8}$/, "Must be a positive integer")
});
var searchQuerySchema = import_zod2.z.object({
  search: import_zod2.z.string().max(255).optional()
});

// src/modules/event/event.route.ts
var router2 = (0, import_express2.Router)();
router2.get("/", validate({ query: searchQuerySchema }), getEvents2);
router2.get("/:id", validate({ params: idParamSchema }), getEventById2);
router2.post(
  "/",
  authenticate,
  authorize("organizer"),
  validate({ body: createEventSchema }),
  createEvent3
);
router2.patch(
  "/:id",
  authenticate,
  validate({ params: idParamSchema, body: updateEventSchema }),
  updateEvent3
);
router2.delete(
  "/:id",
  authenticate,
  validate({ params: idParamSchema }),
  deleteEvent3
);
var event_route_default = router2;

// src/modules/booking/booking.route.ts
var import_express3 = require("express");

// src/modules/booking/booking.repository.ts
async function createBooking(db, eventId, attendeeId, ticketsBooked) {
  const result = await db.query(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
     SELECT id, $2::int, $3::int, price * $3::int
     FROM events
     WHERE id = $1
     RETURNING *`,
    [eventId, attendeeId, ticketsBooked]
  );
  return result.rows[0];
}
async function findBookingById(db, id) {
  const result = await db.query(
    "SELECT * FROM bookings WHERE id = $1",
    [id]
  );
  return result.rows[0];
}
async function findBookingsByAttendee(attendeeId) {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title,
            e.date AS event_date, e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId]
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
async function cancelBooking(db, id) {
  const result = await db.query(
    `UPDATE bookings
     SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [id]
  );
  return result.rows[0];
}

// src/modules/booking/booking.service.ts
function hasPassed(date) {
  return date.getTime() <= Date.now();
}
function createBooking2(userId, input) {
  return withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, input.event_id);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id === userId) {
      throw new AppError(403, "Organizers cannot book their own events");
    }
    if (hasPassed(event.date)) {
      throw new AppError(
        400,
        "Cannot book tickets for an event that has already passed"
      );
    }
    if (event.available_seats < input.tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }
    const booking = await createBooking(
      client,
      event.id,
      userId,
      input.tickets_booked
    );
    await changeAvailableSeats(client, event.id, -input.tickets_booked);
    return booking;
  });
}
function getUserBookings(userId) {
  return findBookingsByAttendee(userId);
}
async function cancelBooking2(bookingId, userId) {
  const found = await findBookingById(pool, bookingId);
  if (!found) {
    throw new AppError(404, "Booking not found");
  }
  if (found.attendee_id !== userId) {
    throw new AppError(403, "You can only cancel your own bookings");
  }
  return withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, found.event_id);
    const booking = await findBookingById(client, bookingId);
    if (!event || !booking) {
      throw new AppError(404, "Booking not found");
    }
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }
    if (hasPassed(event.date)) {
      throw new AppError(
        400,
        "Cannot cancel a booking after the event has started"
      );
    }
    const cancelled = await cancelBooking(client, bookingId);
    await changeAvailableSeats(client, event.id, booking.tickets_booked);
    return cancelled;
  });
}

// src/modules/booking/booking.controller.ts
var createBooking3 = async (req, res) => {
  const booking = await createBooking2(req.user.id, req.body);
  sendSuccess(res, 201, "Tickets booked successfully", booking);
};
var getUserBookings2 = async (req, res) => {
  const bookings = await getUserBookings(req.user.id);
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
};
var cancelBooking3 = async (req, res) => {
  const booking = await cancelBooking2(
    Number(req.params.id),
    req.user.id
  );
  sendSuccess(res, 200, "Booking cancelled successfully", booking);
};

// src/modules/booking/booking.validation.ts
var import_zod3 = require("zod");
var positiveInt = import_zod3.z.number().int().min(1).max(2147483647);
var createBookingSchema = import_zod3.z.object({
  event_id: positiveInt,
  tickets_booked: positiveInt
});
var bookingIdParamSchema = import_zod3.z.object({
  id: import_zod3.z.string().regex(/^[1-9]\d{0,8}$/, "Must be a positive integer")
});

// src/modules/booking/booking.route.ts
var router3 = (0, import_express3.Router)();
router3.use(authenticate);
router3.post(
  "/",
  validate({ body: createBookingSchema }),
  createBooking3
);
router3.get("/", getUserBookings2);
router3.patch(
  "/:id/cancel",
  validate({ params: bookingIdParamSchema }),
  cancelBooking3
);
var booking_route_default = router3;

// src/app.ts
var app = (0, import_express4.default)();
app.use(import_express4.default.json());
app.use("/api/v1/auth", auth_route_default);
app.use("/api/v1/events", event_route_default);
app.use("/api/v1/bookings", booking_route_default);
app.use(notFoundHandler);
app.use(errorHandler);
var app_default = app;

// src/db/initDb.ts
var schema = `
  CREATE TABLE IF NOT EXISTS users (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    email       VARCHAR(255) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,
    role        VARCHAR(20)  NOT NULL DEFAULT 'attendee'
                CHECK (role IN ('attendee', 'organizer')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS events (
    id               SERIAL PRIMARY KEY,
    title            VARCHAR(255)  NOT NULL,
    description      TEXT          NOT NULL,
    category         VARCHAR(100)  NOT NULL,
    date             TIMESTAMPTZ   NOT NULL,
    location         VARCHAR(255)  NOT NULL,
    total_seats      INTEGER       NOT NULL CHECK (total_seats > 0),
    available_seats  INTEGER       NOT NULL,
    price            NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    organizer_id     INTEGER       NOT NULL REFERENCES users(id),
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT events_available_seats_range
      CHECK (available_seats >= 0 AND available_seats <= total_seats)
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id              SERIAL PRIMARY KEY,
    event_id        INTEGER       NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    attendee_id     INTEGER       NOT NULL REFERENCES users(id),
    tickets_booked  INTEGER       NOT NULL CHECK (tickets_booked > 0),
    total_price     NUMERIC(14,2) NOT NULL CHECK (total_price >= 0),
    status          VARCHAR(20)   NOT NULL DEFAULT 'confirmed'
                    CHECK (status IN ('confirmed', 'cancelled')),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_events_organizer_id ON events (organizer_id);
  CREATE INDEX IF NOT EXISTS idx_events_created_at   ON events (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_bookings_event_id   ON bookings (event_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_attendee   ON bookings (attendee_id, created_at DESC);
`;
async function initDb() {
  await pool.query(schema);
}

// src/server.ts
var isServerless = Boolean(process.env.VERCEL);
var dbReady;
function ensureDb() {
  if (!dbReady) {
    dbReady = initDb().catch((error) => {
      dbReady = void 0;
      throw error;
    });
  }
  return dbReady;
}
async function handler(req, res) {
  try {
    await ensureDb();
  } catch (error) {
    console.error("Database initialisation failed:", error);
    res.status(500).json({ success: false, message: "Database unavailable" });
    return;
  }
  app_default(req, res);
}
async function start() {
  await ensureDb();
  const server = app_default.listen(env.port, (error) => {
    if (error) {
      console.error("Failed to start server:", error.message);
      process.exit(1);
    }
    console.log(`Server running on port ${env.port}`);
  });
  const shutdown = () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
if (!isServerless) {
  start().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
  });
}
//# sourceMappingURL=server.js.map