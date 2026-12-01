# Stem Line — backend (NestJS 11 + Prisma 7 + PostgreSQL)

Auth for the dashboard: email/password, Google, password reset, employees + PIN.
Sessions live in **httpOnly cookies** (`access_token` 15 min JWT + rotating `refresh_token`).

## Quick start

```bash
pnpm install                 # also runs `prisma generate`
cp .env.example .env         # fill DATABASE_URL and JWT_ACCESS_SECRET
pnpm prisma:migrate --name init   # creates tables in your PostgreSQL
pnpm prisma:seed             # demo: forexample@gmail.com / Password1, 4 employees, PIN 1234
pnpm start:dev               # http://localhost:3000/api, Swagger: http://localhost:3000/api/docs
```

Frontend (`../frontend`, `pnpm dev`) proxies `/api` → `http://localhost:3000`, so open the app at
http://localhost:5173 — cookies are same-origin.

## Structure

```
src/
  main.ts                     prefix /api, cookies, CORS, ValidationPipe, Swagger (dev)
  app.module.ts               global guards: Throttler + JwtAuthGuard
  ability/jwt-auth.guard.ts   every route needs auth unless @Public()
  common/
    exceptions/app.exception.ts    AppException(status, code, message)
    filters/all-exceptions.filter.ts  → { statusCode, code, message, details? }
  prisma/                     PrismaModule (global), PrismaService (adapter-pg)
  utils/                      env validation, swagger, hashing, types
  modules/
    auth/      config, decorators, dto, entities, guards, interface, strategies,
               auth.controller/service, session.service (refresh rotation, cookies)
    employee/  list, details, verify-pin (5 attempts → blocked), lock
    user/      users repository
    mail/      nodemailer; without SMTP_HOST prints emails to the console
  generated/prisma            Prisma client (git-ignored, `pnpm prisma:generate`)
prisma/
  schema.prisma, seed.ts
```

## API

| Method | Path | Auth | |
|---|---|---|---|
| POST | /api/auth/login | public | `{ email, password }` → sets cookies |
| POST | /api/auth/refresh | refresh cookie | rotates tokens |
| POST | /api/auth/logout | public | revokes session, clears cookies |
| GET | /api/auth/me | ✓ | `{ email, activeEmployee }` |
| GET | /api/auth/google/status | public | `{ enabled }` |
| GET | /api/auth/google | public | redirect to Google (sign in / sign up) |
| GET | /api/auth/google/callback | public | sets cookies → `FRONTEND_URL/select-role` |
| POST | /api/auth/password/forgot | public | always 204, emails a 1-hour link |
| POST | /api/auth/password/reset | public | `{ token, password }`, logs out all sessions |
| GET | /api/employees | ✓ | "Choose" list |
| GET | /api/employees/:id | ✓ | + `blocked` |
| POST | /api/employees/:id/verify-pin | ✓ | `{ pin }` → `success` / `invalid {attemptsLeft}` / `blocked` |
| POST | /api/employees/lock | ✓ | back to the role picker |

Business endpoints that need an unlocked employee: `@UseGuards(ActiveEmployeeGuard)`.

## Google sign-in

1. Google Cloud Console → Credentials → OAuth client ID (Web).
2. Authorized redirect URI: `http://localhost:5173/api/auth/google/callback` (through the Vite proxy).
3. Put `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` into `.env`.

New Google users get an account automatically; an existing email/password account is linked
when Google reports the email as verified.
