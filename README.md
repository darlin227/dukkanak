# Dukkanak | دكانك

A cloud-connected, offline-capable shop management app with an Arabic right-to-left interface.

**Live demo:** https://dukkanak.netlify.app/

Dukkanak helps small shop owners manage everyday operations in one place: sales, inventory, customer debts, purchases, and monthly reports. It supports account-based cloud data across devices and continues working offline after the first sign-in on a device.

## Features

- **Sales and inventory:** record sales, purchases, and stock adjustments.
- **Customer debts:** track credit invoices, manual debts, opening balances, and payments.
- **Monthly reports:** review shop activity and sales reports.
- **Cloud sync:** access the same shop account and data across multiple devices.
- **Offline support:** keep working without a connection; queued operations sync when connectivity returns.
- **Barcode scanning:** find products using the device camera where supported.
- **Product photos:** save product images in private user-specific storage.
- **Photo-assisted product lookup:** compare a product photo with saved product images and show possible matches for confirmation.
- **Backup import:** safely add products and customers from a supported backup file without replacing existing records.

## Built with

- React 19
- TypeScript
- Vite
- Supabase (Authentication, database, and Storage)
- IndexedDB and a service worker for offline support
- ZXing for barcode-scanning fallback
- Tailwind CSS

## How it works

- Each shop uses its own account. Row Level Security (RLS) is used to restrict cloud records to their owner.
- Actions such as sales, purchases, payments, and adjustments are recorded as operations rather than simply overwriting stock or balances.
- When offline, the app stores data locally and queues operations for synchronization when the connection returns.
- Each queued operation has a unique identifier to help prevent duplicate processing during retries.
- Product photos are resized in the browser and stored in a private Supabase Storage bucket.

## Photo matching: an important note

Photo-assisted product lookup is **not an AI model**. It uses on-device colour and layout comparison to suggest possible matches. Similar packaging can cause confusion, so users must confirm a suggested match or search by product name.

## Run locally

Requirements: Node.js 20 or newer and a Supabase project.

1. Clone or download this repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and add your Supabase Project URL and anon/public key.
4. Follow the Supabase setup instructions in [SETUP.md](./SETUP.md).
5. Start the development server:
   ```bash
   npm run dev
   ```

The local development server uses port 3000.

## Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the local development server |
| `npm run build` | Create a production build in `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run the TypeScript check |
| `npm test` | Run the project's logic and static checks |

## Tests and verification

The test suite covers synchronization and duplicate handling, debt accounting and invoice cancellation, startup/offline-queue behavior, backup import, static SQL/security checks, and photo matching.

These tests use an in-memory stand-in for the server where applicable. They do **not** execute the Supabase schema against a live PostgreSQL database. The manual database test script is provided at `supabase/tests/manual_db_tests.sql` for a separate check in a test Supabase project.

## Project structure

```text
supabase/       Database schema, migrations, and manual database tests
src/            Application source code
  components/   User interface components
  hooks/        Application hooks
  lib/          Authentication, backend, operations, and sync logic
public/         Static assets and service worker
tests/          Automated logic and static checks
```

## Known limitations

- New accounts and the first sign-in on a device require an internet connection.
- Photo matching can suggest incorrect matches; users must confirm results.
- Barcode scanning support depends on the browser and device camera.
- There is no email-based password reset because accounts do not use real email addresses. Password changes are available from settings while signed in.
- Two devices creating a customer with the same new name while offline may create separate customer records.
- Very large shops with tens of thousands of sales may experience slower synchronization because shop data is downloaded during sync.
- Supabase free-plan quotas and availability are subject to Supabase's current terms and limits.

For full setup steps, deployment instructions, detailed behavior, and manual verification, see [SETUP.md](./SETUP.md).

---

**Project:** Dukkanak (دكانك)  
**Live website:** https://dukkanak.netlify.app/
