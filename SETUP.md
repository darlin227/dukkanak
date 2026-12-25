# Dukkanak setup and deployment

This guide contains the detailed setup instructions for running your own instance of Dukkanak. The live demo is already available at https://dukkanak.netlify.app/.

## Requirements

- Node.js 20 or newer
- A Supabase account and project
- No credit card is required to create a Supabase free-plan project, subject to Supabase's current terms.

## 1. Create a Supabase project

1. Sign in at https://supabase.com.
2. Create a new project.
3. Choose a project name, a strong database password, and a region.
4. Wait for the project to finish provisioning.

Keep the database password private.

## 2. Create the database tables and security rules

1. In the Supabase dashboard, open **SQL Editor** and create a new query.
2. Open `supabase/schema.sql` in this repository.
3. Copy its contents into the SQL Editor and run it.
4. Confirm that the query completes successfully.

If you are upgrading a database that was already used with real customer/debt data, review the migration notes in the repository before running `supabase/migrations/002_invoice_payment_allocation.sql`. A new project does not need that upgrade migration.

## 3. Configure authentication

The app uses a username-based sign-in flow backed by Supabase Email authentication. The app generates a technical email address from the username.

In the Supabase dashboard:

1. Open **Authentication** and find the Email provider settings.
2. Turn **Confirm email** off while keeping the Email provider enabled.
3. Save the settings.

The app requires passwords to be at least 6 characters. Choose a strong password and do not reuse passwords from other services.

## 4. Configure environment variables

1. In Supabase, open **Project Settings → API**.
2. Copy the **Project URL** and the **anon/public** key.
3. Copy `.env.example` to a new file named `.env`.
4. Add the values:

```env
VITE_SUPABASE_URL="https://YOUR-PROJECT.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR-ANON-PUBLIC-KEY"
```

The anon/public key is intended for client-side use when Row Level Security is correctly configured. **Never put the Supabase `service_role` key or database password in frontend code, a public repository, or a deployed client app.**

Keep your real `.env` file out of Git. The repository's `.gitignore` is configured to ignore `.env*` files while allowing `.env.example`.

## 5. Install, run, and build

From the project folder:

```bash
npm install
npm run dev
```

Open the local address shown by Vite (the project is configured to use port 3000).

To create a production build:

```bash
npm run build
```

The production output is written to the `dist/` folder.

## 6. Deploy to Netlify

For a manual deploy to an existing Netlify site:

1. Build the project with `npm run build`.
2. Open the site's **Deploys** page in Netlify.
3. Upload the generated `dist/` folder using the manual deploy area.
4. Do not upload the source project folder as the deploy output; upload `dist/`.

The repository includes Netlify configuration and public redirect/header files used by the build.

## 7. How key features behave

- **Login:** Supabase Auth handles authentication. The app does not store a plaintext password.
- **Multiple devices:** the same shop account can be used on multiple devices; cloud records are scoped to the account using Row Level Security.
- **Offline queue:** actions made offline are stored locally and synchronized when the connection returns. Operations have unique IDs to reduce duplicate processing on retries.
- **Debts and payments:** customer payments are applied to the oldest unpaid debt first.
- **Cancelled credit invoices:** the unpaid part of the cancelled invoice is removed from the customer's balance. Previously recorded payments remain in the payment history.
- **Product photos:** images are resized in the browser and stored in a private Supabase Storage bucket, with user-specific access.
- **Backup import:** the import flow adds eligible products and customers; it does not replace existing records or restore sales, invoices, debt history, or photos.

## 8. Tests and manual database verification

Run the automated checks with:

```bash
npm test
npm run lint
npm run build
```

The automated tests cover application logic and static checks. They do not execute the Supabase schema against a live PostgreSQL database.

For a separate database check, review `supabase/tests/manual_db_tests.sql` and run it only in a test Supabase project after supplying the required test user IDs. The script is designed to run in a transaction that is rolled back.

## Known operational notes

- A new account and the first login on a device require internet access.
- There is no email-based password reset because accounts do not use real email addresses. A password can be changed from settings while signed in.
- If two devices create a new customer with the same name while offline, separate customer records may be created.
- If two devices sell the last available items while offline, both sales are retained and stock may become negative; correct the quantity from inventory.
- The app downloads the shop's data during synchronization, so very large datasets may take longer to sync.
- Supabase free-plan quotas and project-pause policies can change. Check Supabase's current documentation for up-to-date limits.
