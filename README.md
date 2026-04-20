# Equilibra Booking

Equilibra Booking is the first production-oriented MVP foundation for a multi-professional health clinic booking platform in Santa Fe, Argentina. It is designed for online patient booking, per-professional Google Calendar sync, WhatsApp confirmations and reminders, auditable appointment operations, and future payment-gated booking flows.

## Stack

- Next.js 15 + React 19 + TypeScript
- Tailwind CSS v4
- PostgreSQL + Prisma ORM
- Modular domain services inside the same codebase for the MVP
- Provider abstractions for Google Calendar, WhatsApp, background jobs, and payments

## Current module structure

```text
app/
  (public)/book
  admin/appointments
  admin/settings
  api/public/booking
  professional
prisma/
  schema.prisma
  seed.ts
src/
  components/
  config/
  lib/
  modules/
    admin-dashboard/
    appointments/
    audit-logs/
    auth/
    availability/
    booking-policies/
    calendar-integration/
    patients/
    payments/
    professionals/
    services/
    settings/
    shared/
    whatsapp-notifications/
  styles/
```

## Domain overview

### Core bounded areas

- `professionals`: profile data, linked services, schedule defaults, calendar ownership
- `patients`: patient identity and upsert flow
- `services`: service catalog and professional assignments
- `availability`: slot computation from rules, blocked times, appointments, and calendar busy ranges
- `appointments`: booking, reschedule, cancellation, and status transitions
- `calendar-integration`: provider interfaces for Google Calendar OAuth-driven sync
- `whatsapp-notifications`: outgoing notification abstraction with internal logs
- `booking-policies`: reusable booking rules and payment gating decisions
- `payments`: future-ready payment intents, records, and webhook extension points
- `audit-logs`: auditable domain activity
- `admin-dashboard`: aggregated admin read models

### Appointment lifecycle

Current statuses implemented in schema and services:

- `PENDING`
- `CONFIRMED`
- `RESCHEDULED`
- `CANCELLED_BY_PATIENT`
- `CANCELLED_BY_CLINIC`
- `COMPLETED`
- `NO_SHOW`
- future-ready: `PENDING_PAYMENT`, `PAYMENT_SENT`, `PAYMENT_EXPIRED`, `PARTIALLY_PAID`

### Payment architecture

The payment requirement for Florencia + Osteopathy is prepared through generic policy models instead of a one-off branch:

- `BookingPolicy` handles booking permission and timing rules
- `PaymentPolicy` handles advance percentages and provider behavior
- `Payment` stores payment intents and future external references
- `payments.providers.ts` and `payments.service.ts` are ready for Mercado Pago adapter implementation

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment variables:

```bash
cp .env.example .env
```

3. Update `DATABASE_URL` to point to a PostgreSQL database.

If you want a local database quickly with Docker:

```bash
npm run db:up
```

4. Generate Prisma client and run migrations:

```bash
npm run db:generate
npm run db:migrate
```

5. Seed the database:

```bash
npm run db:seed
```

6. Start the app:

```bash
npm run dev
```

## Environment variables

Required or expected variables:

- `DATABASE_URL`
- `APP_BASE_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_OAUTH_REDIRECT_URL`
- `GOOGLE_ENCRYPTION_KEY`
- `WHATSAPP_PROVIDER`
- `WHATSAPP_API_URL`
- `WHATSAPP_API_TOKEN`
- `WHATSAPP_DEFAULT_COUNTRY_CODE`
- `MERCADO_PAGO_ACCESS_TOKEN`
- `MERCADO_PAGO_WEBHOOK_SECRET`
- `JOBS_PROVIDER`
- `REMINDER_LEAD_HOURS`

## Seed data

The seed includes:

- 4 professionals:
  - Florencia
  - Agustina Acosta
  - Agustina Pereyra
  - Leonardo
- 3 services
- weekly availability rules for weekdays
- calendar connection placeholders
- sample patient
- sample confirmed appointment
- sample notification logs
- payment policy scaffold for Florencia + Osteopathy

## What is mocked today

### Google Calendar

- OAuth metadata storage is modeled in `CalendarConnection`
- provider interface supports create/update/cancel and busy-range retrieval
- admin can connect each professional with Google OAuth from `/admin/settings`
- the app stores encrypted access and refresh tokens and uses the professional's primary calendar
- sync token and webhook fields already exist for future incremental sync

### WhatsApp

- notification service logs every outgoing notification to `NotificationLog`
- when credentials are absent or `WHATSAPP_PROVIDER=mock`, messages are logged locally
- the provider interface is ready for a Meta WhatsApp adapter

### Payments

- payment intent creation is mocked
- Mercado Pago access token and webhook secret are scaffolded
- appointment confirmation-after-payment logic is prepared but not completed

### Background jobs

- environment variables and modular boundaries are prepared
- reminder scheduling still needs a real queue implementation
- the intended next runtime is Redis + BullMQ

## Next implementation steps

1. Add authenticated admin/professional flows with NextAuth or a custom session layer.
2. Replace the mocked Google Calendar adapter with OAuth 2.0 connection and event sync.
3. Add availability querying by date/service from the booking UI instead of free-form time input.
4. Add reminder scheduling through a jobs module with BullMQ and Redis.
5. Implement Mercado Pago payment links and webhook handling using the existing `PaymentPolicy` and `Payment` models.
6. Add integration tests for double-booking prevention, policy decisions, cancellation, rescheduling, and notification logging.

## Notes

- Business logic is intentionally placed in domain services instead of React components.
- The UI is scaffolded to support the required public, admin, professional, and settings views.
- This is a real MVP foundation, not a visual-only demo, but some integrations remain explicitly mocked until credentials and provider work are added.
