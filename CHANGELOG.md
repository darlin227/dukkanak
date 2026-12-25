# Changelog

## Version 2 (fix round)

### Invoice cancellation and customer debt accounting
- Every debt item (credit invoice, manual debt, opening balance) now stores how much of it is paid (`paidAmount`).
- A payment is applied to the oldest unpaid debt first and the allocation is recorded (`payment_allocations` table).
- Cancelling an invoice reverses only that invoice's unpaid amount; payments are never touched. The invoice stays in history as cancelled, is excluded from sales/revenue reports and from "new debts" in the monthly report.
- Stock is restored once; repeated cancel requests / sync retries / two devices cannot reverse twice.
- Cancel dialog now states the unpaid amount and the amount already paid.
- Debt history shows "سُدّد منها / المتبقي منها" for each debt.
- Database: schema upgraded (new columns/table), plus `migrations/002_invoice_payment_allocation.sql` for projects that ran version 1.

### Start-up / offline queue race
- The UI shows an Arabic loading screen and blocks every action until local data and the pending queue are fully restored.
- Sync engine: operations wait for the restore; writes to the device are serialized and always write the latest queue; a failed write rejects the operation instead of losing it; the restore merges instead of overwriting; sync does nothing before restore.

### Backup restore
- New add-only import with validation, preview and explicit confirmation (products and customers only). Full overwrite restore stays unavailable (reason in README).

### Database / security review
- Added input validation inside `apply_op` (quantities, amounts, sizes, photo path must be inside the caller's own folder), `search_path = public, pg_temp`, helper function not callable by clients, new table covered by RLS.
- Added `supabase/tests/manual_db_tests.sql` (run by you, rolled back) and static checks in `tests/staticChecks.test.ts`.

### Tests
- New: debtAccounting, init, backupImport, staticChecks.
