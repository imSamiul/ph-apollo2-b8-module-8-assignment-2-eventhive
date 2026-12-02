# EventHive 🎟️

**EventHive** is a modular, type-safe event management and ticket booking REST API built with **Node.js**, **Express 5**, **TypeScript (strict mode)**, and **PostgreSQL (`pg`)**. Designed as part of the **Programming Hero – Next Level Software Development (Module 10, Assignment 2)** curriculum, this backend platform provides role-based event organization, real-time seat inventory management, parameterized raw SQL persistence, and strict request/response validation without relying on ORMs.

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
// Standard response envelope shape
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
| **`events`** | `id`, `organizer_id` (`FK → users`), `title`, `description`, `location`, `date` (`TIMESTAMPTZ`), `total_seats`, `available_seats`, `price`, `created_at`, `updated_at` (`TIMESTAMPTZ`), `CHECK` constraints for seat/price integrity |
| **`bookings`** | `id`, `event_id` (`FK → events ON DELETE CASCADE`), `attendee_id` (`FK → users`), `tickets_booked`, `total_price`, `status` (`'confirmed' \| 'cancelled'`), `created_at`, `updated_at` (`TIMESTAMPTZ`) |

---

## ✨ Features & API Endpoints

### Health Check
- `GET /` — Server health check endpoint.

### Auth (`/api/v1/auth`)
- `POST /api/v1/auth/signup` — Register a new `attendee` or `organizer` with bcrypt-hashed password.
- `POST /api/v1/auth/login` — Authenticate credentials and issue a signed JWT (`HS256`).

### Events (`/api/v1/events`)
- `POST /api/v1/events` — Create an event *(Organizer only)*.
- `GET /api/v1/events` — List all public events with optional `?search=` filtering.
- `GET /api/v1/events/:id` — Retrieve single event details along with `organizer` metadata.
- `PATCH /api/v1/events/:id` — Update own event *(Organizer owner only)*.
- `DELETE /api/v1/events/:id` — Delete own event *(Organizer owner only; blocked if confirmed bookings exist, cascades cancelled bookings)*.

### Bookings (`/api/v1/bookings`)
- `POST /api/v1/bookings` — Book tickets for an event *(Authenticated users; blocks organizers from booking their own events with `403`, validates available seats and past dates, calculates `total_price`)*.
- `GET /api/v1/bookings/my-bookings` — Retrieve authenticated user's booking history.
- `PATCH /api/v1/bookings/:id/cancel` — Cancel own booking *(Authenticated booking owner; prevents cancelling already-cancelled bookings `409` or past events `400`, restores `tickets_booked` to `available_seats`)*.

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
│   │   └── Local.yml
│   ├── Check Health.yml
│   └── opencollection.yml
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
└── tsconfig.json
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

# Type-check & compile TypeScript to dist/
pnpm build

# Production
pnpm start
```

---

## 🧪 Testing & API Collection

### Automated Test Suite
The integration test suite (`tests/auth.test.ts`, `tests/event.test.ts`, `tests/booking.test.ts`) covers all endpoints, validation edge cases, ownership/role checks, and database constraints:
```bash
pnpm build && pnpm test
```
Latest verified result: **64 / 64 tests passing** with **0 TypeScript compilation errors**.

### Bruno API Collection
A complete Bruno collection is included in `bruno/` with pre-configured folders (`Auth`, `Events`, `Bookings`), `Check Health.yml`, and the `Local.yml` environment for manual endpoint testing.

---

## 👨‍💻 Author

**Samiul Karim**  
Built for **Programming Hero – Next Level Software Development (Module 10, Assignment 2)**

---

## 📄 License

This project is intended for educational and assignment evaluation purposes.
