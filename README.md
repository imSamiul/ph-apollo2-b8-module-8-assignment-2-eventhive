# EventHive 🎟️

**EventHive** is a modular, type-safe event management and ticket booking REST API built with **Node.js**, **Express 5**, **TypeScript (strict mode)**, and **PostgreSQL (`pg`)**. Designed as part of the **Programming Hero – Next Level Software Development (Module 10, Assignment 2)** curriculum, this backend platform provides role-based event organization, real-time seat inventory management, parameterized raw SQL persistence, and strict request/response validation without relying on ORMs.

---

## 🔗 Live Links & Interview Videos

| Resource | Link |
| :--- | :--- |
| **Live Deployment (Vercel)** | https://eventhive-b8a2.vercel.app |
| **GitHub Repository** | https://github.com/imSamiul/ph-apollo2-b8-module-8-assignment-2-eventhive |
| **Interview Video 1 (JWT Authentication)** | https://youtu.be/SzFiUUkHpow?si=inAC6JWavZ1A9I_3 |
| **Interview Video 2 (Role-Based Authorization)** | https://youtu.be/giDt6M-5vL0?si=kq0hSVcqychZ3kt9 |

---

## 🎯 About The Project

Building a reliable ticket reservation backend requires strict input validation, consistent error contracts, timezone-safe scheduling, and clear separation between HTTP transport, business rules, and database persistence. **EventHive** implements a feature-based layered architecture (`route` → `controller` → `service` → `repository`) where every database operation uses native parameterized SQL queries (`$1, $2, ...`) and every endpoint conforms to a standardized JSON envelope.

### Key Highlights

- **Express 5 & Strict TypeScript:** Built on `express@^5.3.0` with `strict: true`, `exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true`, and `verbatimModuleSyntax: true`.
- **Native PostgreSQL (`pg`) Without ORMs:** Uses a shared connection `Pool` and `initDB()` schema bootstrapper with `TIMESTAMPTZ`, `CHECK`, `UNIQUE`, `NOT NULL`, and `ON DELETE CASCADE` constraints.
- **Parameterized SQL Everywhere:** All queries across repositories use parameterized placeholders (`$1, $2, ...`) to prevent SQL injection.
- **Role-Based Access Control (RBAC):** Supports `attendee` and `organizer` roles via JWT authentication (`HS256`) and dedicated `authorize` middleware.
- **Zod v4 Request & Param Validation:** Validates both `req.body` and `req.params` with integer/decimal bounds (`.max(2147483647)` for PostgreSQL `INTEGER` IDs/seats and `.max(99999999.99)` for prices).
- **Centralized Error Handling:** Custom `AppError` class paired with `globalErrorHandler` to map `ZodError` (`400`), PostgreSQL `23505` (`409`), `22P02` (`400`), and JWT errors (`401`) cleanly while hiding internal `500` stack traces.

---

## 🧠 Architecture & Backend Patterns Implemented

EventHive follows a clean modular architecture with dedicated cross-cutting middlewares and utilities:

### 1. Layered Feature Modules (`route` → `controller` → `service` → `repository`)
Each domain (`auth`, `events`, `bookings`, plus `users` repository) separates concerns:
- **Routes** wire middlewares (`authenticate`, `authorize`, `validateParams`, `validateRequest`) to controller handlers.
- **Controllers** extract validated inputs and return standardized responses via `sendResponse`.
- **Services** enforce business rules (e.g., checking resource existence `404` before ownership `403`, preventing organizers from booking their own events, checking past event dates, and updating seat inventory).
- **Repositories** execute parameterized SQL queries against PostgreSQL `Pool`.

### 2. Dual-Format JWT Authentication & Typed `req.user`
In `src/middleware/auth.middleware.ts`, `authenticate` accepts both `Authorization: Bearer <JWT_TOKEN>` and bare `Authorization: <JWT_TOKEN>` headers, verifies the `HS256` token via `src/utils/jwt.ts`, and attaches `{ id, role }` to `req.user` (typed globally via `src/types/express.d.ts`).

### 3. Standardized API Response Envelope
All successful and error responses share a consistent JSON shape powered by `src/utils/sendResponse.ts`:
```ts
{
  success: boolean,
  message: string,
  data?: T,
  meta?: Record<string, unknown>,
  errors?: Array<{ field: string; message: string }>
}
```

### 4. Centralized Error Normalization (`AppError` + `globalErrorHandler`)
`src/middleware/error.middleware.ts` intercepts operational and unexpected errors in one place:
- `AppError` → uses its explicit HTTP status code and message.
- `ZodError` → `400 Bad Request` with structured `{ field, message }[]` entries.
- PostgreSQL `23505` (unique violation) → `409 Conflict`.
- PostgreSQL `22P02` (invalid text representation) → `400 Bad Request`.
- JWT verification/expiration errors → `401 Unauthorized`.
- Unhandled errors → `500 Internal Server Error` without leaking raw SQL or stack traces.

### 5. Timezone-Safe Schema & Boundary Guards
- `initDB()` in `src/db/index.ts` defines `date`, `created_at`, and `updated_at` columns with `TIMESTAMPTZ` so event timestamps are preserved consistently across timezones.
- Validation schemas in `src/utils/common.validation.ts`, `src/modules/events/event.validation.ts`, and `src/modules/bookings/booking.validation.ts` enforce upper bounds (`2147483647` for integer IDs/seats, `99999999.99` for decimal prices) so out-of-range inputs return `400` instead of PostgreSQL range errors.

---

## 🗄️ Database Schema

Initialized automatically on startup via `initDB()` in `src/db/index.ts`:

| Table | Key Columns & Constraints |
| :--- | :--- |
| **`users`** | `id`, `name`, `email` (`UNIQUE`, `NOT NULL`), `password` (bcrypt hash), `role` (`CHECK` in `'attendee'`, `'organizer'`), `created_at`, `updated_at` (`TIMESTAMPTZ`) |
| **`events`** | `id`, `title`, `description`, `category`, `date` (`TIMESTAMPTZ`), `location`, `total_seats`, `available_seats`, `price`, `organizer_id` (`FK → users ON DELETE CASCADE`), `created_at`, `updated_at` (`TIMESTAMPTZ`), `CHECK` constraints for seat/price integrity |
| **`bookings`** | `id`, `event_id` (`FK → events ON DELETE CASCADE`), `attendee_id` (`FK → users ON DELETE CASCADE`), `tickets_booked`, `total_price`, `status` (`'confirmed' \| 'cancelled'`), `created_at`, `updated_at` (`TIMESTAMPTZ`) |

---

## 📚 API Endpoint Documentation

**Base URL:** `https://eventhive-b8a2.vercel.app/api/v1` (Local: `http://localhost:5000/api/v1`)

> Protected routes accept either `Authorization: Bearer <JWT_TOKEN>` or `Authorization: <JWT_TOKEN>`.

### Health Check
- **`GET /health`** — Public
  - **Response (`200 OK`):**
    ```json
    { "status": "OK", "message": "Server is healthy" }
    ```

---

### Auth Endpoints

#### 1. Register User
- **`POST /api/v1/auth/signup`** — Public
- **Request Body:**
  ```json
  {
    "name": "Sarah Organizer",
    "email": "sarah@eventhive.com",
    "password": "securePassword123",
    "role": "organizer"
  }
  ```
  *(Note: `role` defaults to `"attendee"` when omitted.)*
- **Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "User registered successfully",
    "data": {
      "id": 1,
      "name": "Sarah Organizer",
      "email": "sarah@eventhive.com",
      "role": "organizer",
      "created_at": "2026-11-15T10:00:00.000Z"
    }
  }
  ```
- **Errors:** `400` validation error · `409` email already exists

#### 2. Login User
- **`POST /api/v1/auth/login`** — Public
- **Request Body:**
  ```json
  {
    "email": "sarah@eventhive.com",
    "password": "securePassword123"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "token": "<JWT_TOKEN>",
      "user": {
        "id": 1,
        "name": "Sarah Organizer",
        "email": "sarah@eventhive.com",
        "role": "organizer"
      }
    }
  }
  ```
- **Errors:** `400` validation error · `401` invalid credentials

---

### Event Endpoints

#### 3. Create Event
- **`POST /api/v1/events`** — Protected (`organizer` only)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Request Body:**
  ```json
  {
    "title": "Next.js & TypeScript Summit 2027",
    "description": "Full-day conference on modern full-stack engineering.",
    "category": "Technology",
    "date": "2027-06-15T09:00:00.000Z",
    "location": "Dhaka Convention Center",
    "total_seats": 150,
    "price": 1500
  }
  ```
- **Response (`201 Created`):** Returns created event with `available_seats = total_seats` and `organizer_id`.
- **Errors:** `400` validation error / past date · `401` unauthorized · `403` attendee role forbidden

#### 4. Get All Events
- **`GET /api/v1/events`** — Public
- **Query Params (optional):** `?search=<keyword>` (searches `title`, `category`, and `location`)
- **Response (`200 OK`):** Returns `{ success: true, message: "...", data: [...] }`.

#### 5. Get Single Event
- **`GET /api/v1/events/:id`** — Public
- **Response (`200 OK`):** Returns event details along with nested `organizer: { id, name, email }`.
- **Errors:** `400` invalid event ID · `404` event not found

#### 6. Update Event
- **`PATCH /api/v1/events/:id`** — Protected (`organizer` owner only)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Request Body:** Partial fields (`title`, `description`, `category`, `date`, `location`, `total_seats`, `price`)
- **Response (`200 OK`):** Updates provided fields and recalculates `available_seats` when `total_seats` changes.
- **Errors:** `400` invalid ID / empty body / `total_seats < sold` · `401` · `403` not organizer or not owner · `404` event not found

#### 7. Delete Event
- **`DELETE /api/v1/events/:id`** — Protected (`organizer` owner only)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Response (`200 OK`):** `{ "success": true, "message": "Event deleted successfully", "data": null }`
- **Errors:** `400` invalid ID / event has confirmed bookings · `401` · `403` not organizer or not owner · `404` event not found

---

### Booking Endpoints

#### 8. Book Tickets
- **`POST /api/v1/bookings`** — Protected (`attendee` or `organizer`, except event's own organizer)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Request Body:**
  ```json
  {
    "event_id": 1,
    "tickets_booked": 2
  }
  ```
- **Response (`201 Created`):** Returns booking with computed `total_price`, `status: "confirmed"`, and decrements event's `available_seats`.
- **Errors:** `400` validation / past event / insufficient seats · `401` · `403` organizer booking own event · `404` event not found

#### 9. Get User Bookings
- **`GET /api/v1/bookings`** — Protected (any authenticated user; returns only the bookings of `req.user.id`, newest first)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Response (`200 OK`):** Returns authenticated user's booking history with event metadata.
- **Errors:** `401` unauthorized

#### 10. Cancel Booking
- **`PATCH /api/v1/bookings/:id/cancel`** — Protected (booking owner only)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`
- **Response (`200 OK`):** Updates booking `status` to `"cancelled"` and restores `tickets_booked` to the event's `available_seats`.
- **Errors:** `400` invalid ID / event already passed · `401` · `403` booking belongs to another user · `404` booking not found · `409` already cancelled

An exported HTML API reference is also available in [docs/api-docs.html](docs/api-docs.html).

---

## 🛠️ Tech Stack

| Category | Technology |
| :--- | :--- |
| **Runtime** | Node.js (tested on `v24.19.0`) |
| **Framework** | Express `^5.3.0` |
| **Language** | TypeScript `^7.0.2` (`strict: true`) |
| **Database** | PostgreSQL via `pg@^8.23.1` (`Pool`) |
| **Validation** | Zod `^4.6.7` |
| **Authentication** | `jsonwebtoken@^9.0.3` (`HS256`) & `bcrypt@^6.0.0` |
| **Middleware & Env** | `cors@^2.8.6`, `dotenv@^18.0.10` |
| **Build & Deployment** | `tsup@^9.0.0`, Vercel (`@vercel/node`) |
| **Testing & Tooling** | `tsx@^4.23.15` (`node:test` runner), Bruno API Collection, `pnpm` |

---

## 📁 Project Structure

```text
ph-apollo2-b8-module-10-assignment-2-eventhive/
├── bruno/
│   ├── Auth/
│   │   ├── folder.yml
│   │   ├── Login.yml
│   │   └── Signup.yml
│   ├── Bookings/
│   │   ├── Book Event Tickets.yml
│   │   ├── Cancel Booking.yml
│   │   ├── folder.yml
│   │   └── Get User Bookings.yml
│   ├── Events/
│   │   ├── Create Event.yml
│   │   ├── Delete Event.yml
│   │   ├── folder.yml
│   │   ├── Get All Events.yml
│   │   ├── Get Event By ID.yml
│   │   └── Update Event.yml
│   ├── environments/
│   │   ├── Local.yml
│   │   └── Production.yml
│   ├── Check Health.yml
│   └── opencollection.yml
├── docs/
│   └── api-docs.html
├── src/
│   ├── config/
│   │   ├── cors.ts
│   │   └── index.ts
│   ├── db/
│   │   └── index.ts
│   ├── errors/
│   │   └── AppError.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts
│   │   ├── authorize.middleware.ts
│   │   ├── error.middleware.ts
│   │   ├── logger.middleware.ts
│   │   └── validate.middleware.ts
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.routes.ts
│   │   │   ├── auth.service.ts
│   │   │   └── auth.validation.ts
│   │   ├── bookings/
│   │   │   ├── booking.controller.ts
│   │   │   ├── booking.repository.ts
│   │   │   ├── booking.routes.ts
│   │   │   ├── booking.service.ts
│   │   │   └── booking.validation.ts
│   │   ├── events/
│   │   │   ├── event.controller.ts
│   │   │   ├── event.repository.ts
│   │   │   ├── event.routes.ts
│   │   │   ├── event.service.ts
│   │   │   └── event.validation.ts
│   │   └── users/
│   │       └── user.repository.ts
│   ├── types/
│   │   ├── booking.types.ts
│   │   ├── event.types.ts
│   │   ├── express.d.ts
│   │   ├── jwt.types.ts
│   │   ├── sendResponse.types.ts
│   │   └── user.types.ts
│   ├── utils/
│   │   ├── common.validation.ts
│   │   ├── jwt.ts
│   │   └── sendResponse.ts
│   ├── app.ts
│   └── index.ts
├── tests/
│   ├── auth.test.ts
│   ├── booking.test.ts
│   └── event.test.ts
├── .env.example
├── .gitignore
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── README.md
├── tsconfig.json
├── tsup.config.ts
└── vercel.json
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** 22.x or 24.x
- **pnpm** (`pnpm@12.23.0`)
- **PostgreSQL** database instance

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your PostgreSQL connection string and JWT secret:
```env
PORT=5000
ALLOW_ORIGINS=http://localhost:3000
DATABASE_URL=postgresql://user:password@localhost:5432/eventhive
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRES_IN=7d
```

### 3. Run in Development or Production
```bash
# Development (watch mode with tsx)
pnpm dev

# Type-check with TypeScript
pnpm typecheck

# Bundle with tsup to dist/
pnpm build

# Production
pnpm start
```

---

## 🧪 Testing & API Collection

### Automated Test Suite
The integration test suite (`tests/auth.test.ts`, `tests/event.test.ts`, `tests/booking.test.ts`) covers all endpoints, validation edge cases, ownership/role checks, and database constraints:
```bash
pnpm typecheck && pnpm build && pnpm test
```
Latest verified result: **64 / 64 tests passing** with **0 TypeScript compilation errors**.

### Bruno API Collection
A complete Bruno collection is included in `bruno/` with pre-configured folders (`Auth`, `Events`, `Bookings`), `Check Health.yml`, `Local.yml`, and `Production.yml` (`https://eventhive-b8a2.vercel.app`) for testing both locally and in production.

---

## 👨‍💻 Author

**Samiul Karim**  
Built for **Programming Hero – Next Level Software Development (Module 10, Assignment 2)**

---

## 📄 License

This project is intended for educational and assignment evaluation purposes.
