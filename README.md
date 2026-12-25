# Dukkanak (دكانتك) – cloud + offline version

Arabic (RTL) shop app: sales, debts notebook, inventory, monthly report.
This version adds: persistent login, one account on many devices, cloud database (Supabase free plan),
offline mode with automatic sync, product photos, barcode scanning and photo-assisted product lookup for purchases.

The interface, design and Arabic texts of the original app are unchanged. Nothing in this project publishes,
uploads or deploys anything by itself.

---

## 1. What you must set up yourself (one time, free)

You need: a computer with **Node.js 20 or newer** installed (https://nodejs.org), and a free Supabase account.
No credit card is needed for either.

### Step 1 – Create the Supabase project
1. Go to https://supabase.com and sign up (free plan).
2. Click **New project**, choose a name and a database password (keep it somewhere safe), choose the region closest to you.
3. Wait until the project is ready.

### Step 2 – Create the tables and security rules
1. In the Supabase dashboard open **SQL Editor** -> **New query**.
2. Open the file `supabase/schema.sql` from this project, copy all of it, paste it, press **Run**.
3. It must finish with "Success". It is safe to run again, and it also upgrades a project that ran the first version of this schema.
4. **Only if you already used the first version with real customers/debts:** after step 3, open `supabase/migrations/002_invoice_payment_allocation.sql`, paste and run it once. It never deletes or edits balances; it prints a NOTICE for any customer whose balance needs a manual look. A brand-new project does not need it.

### Step 3 – Turn OFF e-mail confirmation (required)
Shop owners log in with a username, not an e-mail. The app creates a hidden technical e-mail from the username,
so no e-mail can ever be confirmed.
1. Dashboard -> **Authentication** -> **Providers** (or **Sign In / Providers**) -> **Email**.
2. Turn **OFF** "Confirm email". Keep "Enable Email provider" ON. Save.
3. (Optional) In the same area, keep the minimum password length at 6 (the app requires at least 6 characters).

### Step 4 – Copy the two public keys
1. Dashboard -> **Project Settings** -> **API**.
2. Copy **Project URL** and the **anon / public** key.
3. In this project folder, copy `.env.example` to a new file named `.env` and paste the values:
   ```
   VITE_SUPABASE_URL="https://xxxxxxxx.supabase.co"
   VITE_SUPABASE_ANON_KEY="eyJ...."
   ```
   The anon key is public by design; Row Level Security protects the data.
   **Never** use or paste the `service_role` key anywhere in this project.

### Step 5 – Build
Open a terminal in the project folder:
```
npm install
npm run build
```
The finished website is the **`dist`** folder.
(Environment variables are baked into the build, so you do not need to set any variables on Netlify when you upload `dist` manually.)

### Step 6 – Upload to your existing Netlify site (manual, you do it)
1. Netlify dashboard -> your site -> **Deploys**.
2. Drag the **`dist`** folder onto the "Drag and drop your site output folder here" box.
3. The site keeps its current address.
`dist/_redirects` (page refresh works) and `dist/_headers` are copied automatically from `public/`.
Do not upload the project folder itself; upload only `dist`.

Optional – run locally first: `npm run dev` (http://localhost:3000). Camera and the service worker need HTTPS or localhost.

---

## 2. How it works (short)

| Topic | How |
|---|---|
| Login | Supabase Auth. Username -> hidden e-mail (`<hash>@dukkanak.app`). Password is never stored by the app; Supabase stores only a hash. Session is kept on the device until **تسجيل الخروج**. Logout only affects the current device. |
| One account, many devices | One account = one shop. Every row in the cloud belongs to that account (Row Level Security). Same username+password on any device shows the same data. |
| Stock/debts | Never overwritten. Every action (sale, purchase, adjustment, payment, cancellation) is an operation that adds/subtracts, so several devices can work at the same time. |
| Offline | The app files are cached by a service worker (`public/sw.js`), data and photos are cached in IndexedDB, and every action is saved in a queue on the device. When the connection returns the queue is sent automatically. Each operation has a unique id, so a retry can never create a duplicate. |
| Status badge | In the header: متصل / غير متصل / جاري المزامنة, with the number of waiting operations. Tap it to sync now. |
| Debts and invoices | Every debt (credit invoice, manual debt, opening balance) is tracked separately with how much of it is paid. A customer payment is applied to the **oldest unpaid debt first** and the app records exactly which debt it paid. The customer's balance is always the sum of the unpaid parts of their non-cancelled debts. |
| Cancel sale | "إلغاء" instead of delete. Stock returns exactly once. For a credit invoice only the **unpaid part of that invoice** is taken off the customer's balance. Payments are never changed or erased: money already paid on a cancelled invoice stays recorded as a received payment (the shop owner returns it to the customer if needed; the cancel dialog says so). The invoice stays in history as ملغاة, is excluded from sales/revenue reports, and cancelling twice (or from two devices, or after a sync retry) never reverses anything twice. |
| Start-up safety | The app shows "جاري تحميل بيانات الدكان..." and blocks every action until the device copy and the whole offline queue are restored. Operations created right after start-up are added after the old ones, never instead of them. |
| Restore backup | Settings -> "استيراد منتجات وزبائن من نسخة احتياطية (إضافة فقط)". The file is validated, a preview is shown, and you must tick a confirmation before anything is added. It only ADDS new products and customers (customer balance becomes an opening balance); anything with an id that already exists is skipped; nothing is deleted or changed. Sales, invoices, debt history and photos are not restored. |
| Negative stock | If two devices sell the same last items offline, both sales are kept and stock becomes negative. A warning appears; correct the quantity from the inventory page. |
| Photos | Resized in the browser (max 640 px, JPEG) before upload to a **private** Supabase Storage bucket; each user can only read/write their own folder. |
| Purchases | Inventory page -> **تسجيل مشتريات**. Find the product by search (always available), barcode scan, or photo. Nothing changes until you enter quantity + price and press **تأكيد وتسجيل الشراء**. Cost price of the product becomes the latest purchase price. |

## 3. Known limitations (please read)

* **Photo matching is NOT AI.** It uses a simple on-device colour/layout comparison. It works best when the new photo is taken similarly to the saved photo (same side, similar distance) and for products with different packaging colours. It can confuse similar packaging, so it only shows up to 4 "possible matches" and you must confirm. If nothing is close it says so and you search by name. A neural-network model would be more accurate but needs a large model file that must be downloaded; it was not added to keep the app light and free.
* Barcode scanning uses the browser's built-in detector where available (Chrome on Android) and falls back to the free ZXing library (iPhone/Safari). Real-world scan quality depends on the camera and light.
* New accounts and first login on a device need internet. After that the app opens and works offline.
* No "forgot password" by e-mail (accounts have no real e-mail). A password can be changed from the settings while logged in. Keep it safe.
* Usernames are not secret: someone can test whether a username is taken.
* Two devices creating the same new debtor name offline create two customers with that name.
* A full "replace everything from a backup" restore is intentionally NOT available: it would overwrite the shared data of every device and cannot be done without risking existing data. The add-only import above is the safe version. "إعادة تعيين البيانات التجريبية" was removed for the same reason. Backup download remains.
* If the customer already paid something on an invoice that is then cancelled, the app does not refund or convert it to credit; it stays a received payment. The shop owner decides how to return the money.
* In the payment allocation the oldest debt is paid first. If you prefer another rule (for example choosing the invoice at payment time), it needs a small change.
* The app downloads the full shop data when syncing. This is fine for a normal small shop; a shop with tens of thousands of sales may become slower.
* Old browser data (localStorage of the previous version) is **not deleted and not used**.
* Supabase free plan has limits (database size, storage, monthly traffic) and may pause a project that is not used for a long time. Check the current limits on the Supabase pricing page; open the project dashboard if it was paused.
* Updates: after you upload a new build, devices get it the next time the app is opened online (may need one extra reopen).

## 4. Tests

`npm test` runs these logic tests (no browser, no database needed): sync engine and duplicates (11), invoice cancellation / debt accounting incl. a randomised invariant test (11), start-up and offline-queue race conditions (10), safe backup import (7), static SQL/security checks (7), photo matching (1).

What these tests do and do NOT prove:
* They run the app's own rules against an in-memory stand-in for the server. They do **not** execute `supabase/schema.sql`. The SQL was checked only by code review and by static checks (balanced blocks, RLS on every table, no write grants, every operation type present, no secrets). It was **not** run on PostgreSQL/Supabase.
* To verify the real database yourself, open `supabase/tests/manual_db_tests.sql`, paste two test user ids, and run it in the Supabase SQL Editor. It runs in a transaction that is rolled back, so it changes nothing permanently. (Not run by the author.)
* `npm run build` needs internet for `npm install`; run it on your computer.

Manual checklist with your real Supabase project (two phones or a phone + computer):
1. Register a shop on phone A; open the site on device B and log in with the same username/password.
2. Add a product with a photo on A; it appears on B (photo too).
3. Turn on airplane mode on A, sell the product, close the browser, reopen (still offline): sale is there and the badge shows 1 waiting.
4. Turn the internet back on: badge returns to متصل, B shows the sale after a few seconds.
5. Cancel the sale on B: stock and customer debt return on both.
6. Close the browser fully, reopen: still logged in. Press تسجيل الخروج: login screen appears.

## 5. Project map

```
supabase/schema.sql      database, security rules, apply_op() function, photo bucket
src/lib/ops.ts           operation types + the rules for stock/debt (mirrored in schema.sql)
src/lib/syncEngine.ts    offline queue, sync, retry
src/lib/backend.ts       talks to Supabase
src/lib/auth.ts          username/password login
src/lib/imageMatch.ts    on-device photo matching
src/hooks/useShop.ts     keeps data fresh (online/offline events, realtime, polling)
src/components/          original screens (edited) + PurchaseModal, BarcodeScanner, ImagePicker, ProductImage, ConnectionBadge
public/sw.js             service worker (offline)
tests/                   logic tests
```
The files `POS.tsx`, `Dashboard.tsx`, `SalesHistory.tsx`, `StandaloneExportModal.tsx` and `src/utils/generateStandaloneHtml.ts` are not used by the app (they were already unused) and were left untouched. The standalone HTML export is not compatible with cloud data.
