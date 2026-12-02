# EventHive API

A REST API for an event and ticket booking platform. Organizers publish events with a fixed number of seats, and attendees book and cancel tickets. Seats are tracked as inventory, so an event can never be oversold, even when many people book at the same moment.

## Links

| | |
| :-- | :-- |
| **Live API** | `<ADD YOUR RENDER URL HERE>` |
| **GitHub repository** | [musfiqurrabeg/EventHive](https://github.com/musfiqurrabeg/EventHive.git) |
| **Interview video** | [Drive Link](https://drive.google.com/drive/folders/1eNXC0AThdY4uj4FWGv4UxhwhMaCdTCQA?usp=sharing) |

Base path for every endpoint: `/api/v1`

## Tech stack

| Technology | Use |
| :-- | :-- |
| Node.js 22 / 24 (LTS) | Runtime |
| TypeScript (strict mode) | Language |
| Express 5 | Web framework |
| PostgreSQL + `pg` (`Pool`) | Database, raw parameterized SQL, no ORM |
| bcrypt | Password hashing (10 salt rounds) |
| jsonwebtoken | JWT creation and verification |
| Zod | Request body, query and path validation |

## Roles

| Role | Can do |
| :-- | :-- |
| `attendee` | Sign up and log in, browse and search events, book tickets, view and cancel their own bookings |
| `organizer` | Everything an attendee can do, except booking their own events (`403`). Also creates, updates and deletes their own events |

## Architecture

The project is split by feature, and each feature is split into layers:

```
route → controller → service → repository → PostgreSQL
```

| Layer | Responsibility |
| :-- | :-- |
| route | Maps a URL and method to a chain of middleware and a controller |
| controller | Reads the request, calls the service, sends the response. No logic |
| service | Business rules. Throws `AppError` when a rule is broken |
| repository | The only place with SQL. Every query is parameterized (`$1, $2`) |

Errors from any layer are caught by one centralized error middleware, which sends the standard error response and never exposes stack traces or SQL.

```text
├── README.md
├── package.json
├── tsconfig.json
├── .env.example
└── src/
    ├── app.ts                      Express app: JSON parser, routes, 404, error handler
    ├── server.ts                   Creates the tables, starts the server
    ├── config/
    │   ├── env.ts                  Loads and checks environment variables
    │   └── db.ts                   pg Pool and the withTransaction helper
    ├── db/
    │   └── initDb.ts               CREATE TABLE statements (safe to run on every start)
    ├── middleware/
    │   ├── auth.middleware.ts      authenticate (JWT) and authorize (roles)
    │   ├── validate.middleware.ts  Zod validation for body, params and query
    │   └── error.middleware.ts     404 handler and centralized error handler
    ├── types/
    │   └── express.d.ts            Adds req.user to Express's Request type
    ├── utils/
    │   ├── AppError.ts             Error class carrying an HTTP status code
    │   └── response.ts             sendSuccess helper
    └── modules/
        ├── auth/                   signup, login
        ├── event/                  create, list and search, get one, update, delete
        └── booking/                book, list own bookings, cancel
            └── *.route.ts, *.controller.ts, *.service.ts,
                *.repository.ts, *.validation.ts
```

## Database schema

The tables are created automatically when the server starts. The rules are enforced in the database as well as in the code, using `CHECK`, `UNIQUE`, `NOT NULL` and foreign keys.

**users**

| Column | Type | Rules |
| :-- | :-- | :-- |
| id | SERIAL | primary key |
| name | VARCHAR(255) | required |
| email | VARCHAR(255) | required, unique |
| password | VARCHAR(255) | required, bcrypt hash, never returned |
| role | VARCHAR(20) | required, default `attendee`, only `attendee` or `organizer` |
| created_at, updated_at | TIMESTAMPTZ | set automatically |

**events**

| Column | Type | Rules |
| :-- | :-- | :-- |
| id | SERIAL | primary key |
| title, category, location | VARCHAR | required |
| description | TEXT | required |
| date | TIMESTAMPTZ | required |
| total_seats | INTEGER | required, greater than 0 |
| available_seats | INTEGER | required, between 0 and `total_seats` |
| price | NUMERIC(10,2) | required, 0 or more |
| organizer_id | INTEGER | required, references `users.id` |
| created_at, updated_at | TIMESTAMPTZ | set automatically |

**bookings**

| Column | Type | Rules |
| :-- | :-- | :-- |
| id | SERIAL | primary key |
| event_id | INTEGER | required, references `events.id`, `ON DELETE CASCADE` |
| attendee_id | INTEGER | required, references `users.id` |
| tickets_booked | INTEGER | required, greater than 0 |
| total_price | NUMERIC(14,2) | required, calculated as `price * tickets_booked` |
| status | VARCHAR(20) | required, default `confirmed`, only `confirmed` or `cancelled` |
| created_at, updated_at | TIMESTAMPTZ | set automatically. `updated_at` is refreshed on every update |

## Getting started

### Requirements

- Node.js 22 or 24
- A PostgreSQL database (for example a free one on [Neon](https://neon.tech))

### Setup

```bash
git clone <ADD YOUR GITHUB REPO URL HERE>
cd eventhive-api
npm install
cp .env.example .env     # then edit .env with your own values
npm run dev
```

The server prints `Server running on port 3000` when it is ready. The tables are created on first start.

### Scripts

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Runs the server and restarts it on every file change |
| `npm run build` | Compiles TypeScript into `dist/` |
| `npm start` | Runs the compiled server (`dist/server.js`) |
| `npm run typecheck` | Type-checks the project without writing files |

### Environment variables

Copy `.env.example` to `.env`:

```env
# Port the server listens on
PORT=3000

# PostgreSQL connection string (NeonDB / Supabase / Aiven)
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require

# Secret used to sign JWTs - use a long random string
JWT_SECRET=replace_me_with_a_long_random_string

# How long a token stays valid (e.g. 7d, 12h, 30m)
JWT_EXPIRES_IN=7d
```

| Variable | Required | Description |
| :-- | :-- | :-- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_SECRET` | yes | Secret for signing tokens. The server refuses to start without it |
| `JWT_EXPIRES_IN` | no | Token lifetime, default `7d` |
| `PORT` | no | Default `3000` |

## Authentication

Protected endpoints need a JWT in the `Authorization` header. Both forms are accepted:

```
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

The token payload is `{ "id": <user id>, "role": "<role>" }`. You get a token from `POST /api/v1/auth/login`.

| Problem | Status |
| :-- | :-- |
| Token missing, malformed, expired or invalid | `401` |
| Valid token, but the role is not allowed | `403` |

For endpoints with an `:id`, the API checks that the resource exists first (`404`), then whether you are allowed to use it (`403`).

## Response format

Success:

```json
{
  "success": true,
  "message": "Operation description",
  "data": {}
}
```

Error:

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

The `errors` array is only present for validation failures.

| Status | Meaning |
| :-- | :-- |
| `200` | Successful GET, PATCH, DELETE |
| `201` | Resource created |
| `400` | Validation failure, invalid id, not enough seats, event already passed, `total_seats` below tickets sold, event has confirmed bookings |
| `401` | Missing, expired or invalid token |
| `403` | Wrong role, organizer booking their own event, resource owned by someone else |
| `404` | Event, booking or route not found |
| `409` | Email already registered, booking already cancelled |
| `500` | Unexpected server or database error |

---

## API reference

### Auth

#### 1. Sign up

`POST /api/v1/auth/signup` · Public

`role` is optional and defaults to `attendee`. Only `attendee` and `organizer` are accepted. Passwords must be 6 to 72 characters.

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

`201 Created`

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

Errors: `400` validation failure · `409` email already registered

#### 2. Log in

`POST /api/v1/auth/login` · Public

```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```

`200 OK`

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<JWT_TOKEN>",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```

Errors: `400` validation failure · `401` invalid email or password (the same message for both cases)

### Events

#### 3. Create event

`POST /api/v1/events` · Protected · `organizer` only

`organizer_id` is taken from the token, never from the body. `available_seats` starts equal to `total_seats`. `price` can have at most 2 decimals.

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.0
}
```

`201 Created`

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

Errors: `400` validation failure · `401` missing or invalid token · `403` caller is not an organizer

#### 4. Get all events

`GET /api/v1/events` or `GET /api/v1/events?search=TypeScript` · Public

`search` is optional. It is a case-insensitive partial match on `title` or `description`. Results are newest first. An empty result returns `200` with `"data": []`.

`200 OK`

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2026-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  ]
}
```

#### 5. Get one event

`GET /api/v1/events/:id` · Public

`200 OK`

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com"
    },
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

Errors: `400` invalid id · `404` event not found

#### 6. Update event

`PATCH /api/v1/events/:id` · Protected · Only the organizer who created the event

Send at least one of `title`, `description`, `category`, `date`, `location`, `total_seats`, `price`. Only the fields you send are changed.

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

When `total_seats` changes, `available_seats = new_total_seats - tickets already sold` (confirmed bookings only). If that would be negative, the request is rejected with `400`. Example: 50 seats with 10 sold, updating `total_seats` to 60, gives `available_seats = 50`. Changing `price` only affects future bookings. Existing bookings keep their `total_price`.

`200 OK`

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 60,
    "available_seats": 60,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T11:00:00.000Z"
  }
}
```

Errors: `400` validation failure, empty body, or `total_seats` below tickets sold · `401` · `403` not the owner · `404` event not found

#### 7. Delete event

`DELETE /api/v1/events/:id` · Protected · Only the organizer who created the event

An event with any confirmed booking cannot be deleted. Cancelled bookings of the event are deleted with it.

`200 OK`

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

Errors: `400` event has confirmed bookings · `401` · `403` not the owner · `404` event not found

### Bookings

#### 8. Book tickets

`POST /api/v1/bookings` · Protected · `attendee` or `organizer`

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

Rules, checked in this order:

1. The event must exist, otherwise `404`.
2. An organizer cannot book their own event, otherwise `403`.
3. The event date must not have passed, otherwise `400`.
4. `available_seats` must be at least `tickets_booked`, otherwise `400`.
5. `total_price = event price * tickets_booked`.
6. `available_seats` is reduced and the booking is saved as `confirmed`.

`201 Created`

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

Errors: `400` validation failure, insufficient seats, or event already passed · `401` · `403` organizer booking their own event · `404` event not found

#### 9. Get my bookings

`GET /api/v1/bookings` · Protected · Any logged-in user

Returns only the bookings of the logged-in user, newest first. An empty list returns `200` with `"data": []`.

`200 OK`

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

Errors: `401` missing or invalid token

#### 10. Cancel booking

`PATCH /api/v1/bookings/:id/cancel` · Protected · Only the user who owns the booking

Rules, checked in this order:

1. The booking must exist (`404`) and belong to you (`403`).
2. It must not already be cancelled, otherwise `409`.
3. The event must not have started, otherwise `400`.
4. The booking becomes `cancelled` and its tickets go back to `available_seats`.

`200 OK`

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```

Errors: `400` invalid id or event already passed · `401` · `403` booking belongs to another user · `404` booking not found · `409` already cancelled

---

## Design notes

- **No overselling.** Booking, cancelling, updating `total_seats` and deleting an event each run in one database transaction and lock the event row first (`SELECT ... FOR UPDATE`). Requests for the same event are handled one after another. In testing, 20 simultaneous bookings for 5 seats produced exactly 5 confirmed bookings.
- **SQL injection safe.** Every query uses `$1, $2` placeholders. The only dynamic SQL is the `SET` list of the event update, and its column names come from a fixed list in the code, never from the request.
- **Exact prices.** Prices are `NUMERIC`, so they are returned as strings such as `"1500.00"`. `total_price` is calculated inside the database, which avoids floating-point errors.
- **Clean errors.** Database and unexpected errors are turned into generic messages. Stack traces and SQL never reach the client.
- **Events in the past can be created.** The API does not block past dates when creating an event. The rules about booking or cancelling an event that has already passed are enforced when booking and cancelling.
- **Emails are stored in lowercase**, so `Sarah@Mail.com` and `sarah@mail.com` are the same account.

## Deployment

Hosted on **Vercel** (serverless function) with a **Neon** PostgreSQL database.

1. Create a Neon project and copy its connection string.
2. Build the bundle and commit it. `vercel.json` serves `dist/server.js`, so that file must be in the repository:

   ```bash
   npm run build
   git add dist && git commit -m "Update build"
   ```

3. Deploy, either way:
   - **CLI:** `npm i -g vercel`, then `vercel login`, then `vercel --prod`.
   - **Dashboard:** import the GitHub repository at vercel.com/new.
4. In the Vercel project settings, add the environment variables `DATABASE_URL`, `JWT_SECRET` and `JWT_EXPIRES_IN`. `.env` is never uploaded. Redeploy after adding them.
5. The tables are created automatically on the first request.

On Vercel the app is exported as a request handler instead of listening on a port. Locally, `npm run dev` and `npm start` still listen on `PORT`.

## Quick test

```bash
BASE=http://localhost:3000/api/v1

# 1. Create an organizer
curl -X POST $BASE/auth/signup -H "Content-Type: application/json" \
  -d '{"name":"Sarah Connor","email":"sarah@eventhive.com","password":"securePassword123","role":"organizer"}'

# 2. Log in and copy the token from the response
curl -X POST $BASE/auth/login -H "Content-Type: application/json" \
  -d '{"email":"sarah@eventhive.com","password":"securePassword123"}'

# 3. Create an event
curl -X POST $BASE/events -H "Content-Type: application/json" -H "Authorization: Bearer <JWT_TOKEN>" \
  -d '{"title":"TypeScript Advanced Architecture","description":"Deep dive.","category":"tech","date":"2030-12-10T10:00:00.000Z","location":"Dhaka Tech Hub","total_seats":50,"price":1500}'

# 4. Browse and search events (public)
curl "$BASE/events?search=typescript"
```

## Interview video

`<ADD YOUR VIDEO LINK HERE>`

Questions answered: `<WRITE THE 2 QUESTIONS YOU CHOSE>`
