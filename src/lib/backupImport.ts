/**
 * Safe "restore from backup" (ADD-ONLY).
 *
 * What it does:  adds products (with their quantity) and customers (with their current balance as an opening
 *                balance) found in a backup file. Items whose id already exists are SKIPPED, so importing the same
 *                file twice cannot create duplicates.
 * What it NEVER does: delete, replace or edit anything that already exists; import sales/invoices, debt history
 *                or photos (importing sales would change stock and debts a second time, which cannot be done safely).
 * The file is validated strictly (it may come from anywhere) and the owner sees a preview before confirming.
 */
import { Op, makeOp, newId } from './ops';
import { Product } from '../types';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_ITEMS = 5000;
const ID_RE = /^[A-Za-z0-9_.:-]{1,100}$/;

export interface ImportCustomer {
  id: string;
  name: string;
  phone: string;
  notes?: string;
  initialDebt: number;
}

export interface ImportPlan {
  products: Product[];
  customers: ImportCustomer[];
  skippedExistingProducts: number;
  skippedExistingCustomers: number;
  invalidProducts: number;
  invalidCustomers: number;
  ignoredSales: number;
  exportDate?: string;
  shopName?: string;
}

export type ParseResult = { ok: true; plan: ImportPlan } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length <= max ? v : null);
const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;

export function parseBackup(text: string, existing: { productIds: Set<string>; customerIds: Set<string> }): ParseResult {
  if (text.length > MAX_FILE_BYTES) return { ok: false, error: 'الملف كبير جداً. الحد الأقصى 10 ميغابايت.' };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'الملف ليس نسخة احتياطية صالحة (تعذر قراءته).' };
  }
  if (!isObj(data)) return { ok: false, error: 'الملف ليس نسخة احتياطية صالحة.' };

  const rawProducts = data.products;
  const rawDebts = data.debts;
  if (rawProducts !== undefined && !Array.isArray(rawProducts)) return { ok: false, error: 'بنية المنتجات في الملف غير صحيحة.' };
  if (rawDebts !== undefined && !Array.isArray(rawDebts)) return { ok: false, error: 'بنية الزبائن في الملف غير صحيحة.' };
  const productList = (rawProducts as unknown[] | undefined) ?? [];
  const debtList = (rawDebts as unknown[] | undefined) ?? [];
  if (productList.length === 0 && debtList.length === 0) return { ok: false, error: 'لا توجد منتجات أو زبائن داخل هذا الملف.' };
  if (productList.length > MAX_ITEMS || debtList.length > MAX_ITEMS) return { ok: false, error: `عدد العناصر كبير جداً (الحد الأقصى ${MAX_ITEMS}).` };

  const plan: ImportPlan = {
    products: [],
    customers: [],
    skippedExistingProducts: 0,
    skippedExistingCustomers: 0,
    invalidProducts: 0,
    invalidCustomers: 0,
    ignoredSales: Array.isArray(data.sales) ? data.sales.length : 0,
    exportDate: typeof data.exportDate === 'string' ? data.exportDate.slice(0, 10) : undefined,
    shopName: isObj(data.shopSettings) && typeof data.shopSettings.shopName === 'string' ? data.shopSettings.shopName.slice(0, 80) : undefined,
  };

  const seenP = new Set<string>();
  for (const raw of productList) {
    if (!isObj(raw)) { plan.invalidProducts++; continue; }
    const id = str(raw.id, 100);
    const name = str(raw.name, 200)?.trim();
    const price = num(raw.price, 0, 1e9);
    const cost = raw.costPrice === undefined ? 0 : num(raw.costPrice, 0, 1e9);
    const quantity = raw.quantity === undefined ? 0 : num(raw.quantity, -1e9, 1e9);
    const minQ = raw.minQuantityAlert === undefined ? 5 : num(raw.minQuantityAlert, 0, 1e9);
    const category = raw.category === undefined ? '' : str(raw.category, 100);
    const unit = raw.unit === undefined ? 'قطعة' : str(raw.unit, 30);
    const barcode = raw.barcode === undefined || raw.barcode === null ? undefined : str(raw.barcode, 100);
    if (!id || !ID_RE.test(id) || !name || price === null || cost === null || quantity === null || minQ === null || category === null || unit === null || barcode === null) {
      plan.invalidProducts++;
      continue;
    }
    if (seenP.has(id)) { plan.invalidProducts++; continue; }
    seenP.add(id);
    if (existing.productIds.has(id)) { plan.skippedExistingProducts++; continue; }
    plan.products.push({ id, name, category: category || '', price, costPrice: cost, quantity, minQuantityAlert: minQ, barcode: barcode || undefined, unit: unit || 'قطعة', updatedAt: new Date().toISOString() });
  }

  const seenC = new Set<string>();
  for (const raw of debtList) {
    if (!isObj(raw)) { plan.invalidCustomers++; continue; }
    const id = str(raw.id, 100);
    const name = str(raw.name, 200)?.trim();
    const phone = raw.phone === undefined ? '' : str(raw.phone, 40);
    const notes = raw.notes === undefined || raw.notes === null ? undefined : str(raw.notes, 500);
    const debt = raw.totalDebt === undefined ? 0 : num(raw.totalDebt, 0, 1e12);
    if (!id || !ID_RE.test(id) || !name || phone === null || notes === null || debt === null) { plan.invalidCustomers++; continue; }
    if (seenC.has(id)) { plan.invalidCustomers++; continue; }
    seenC.add(id);
    if (existing.customerIds.has(id)) { plan.skippedExistingCustomers++; continue; }
    plan.customers.push({ id, name, phone: phone || '', notes: notes || undefined, initialDebt: debt });
  }

  if (plan.products.length === 0 && plan.customers.length === 0) {
    return { ok: false, error: 'لا يوجد شيء جديد لاستيراده: كل العناصر موجودة مسبقاً أو غير صالحة.' };
  }
  return { ok: true, plan };
}

/** The operations to run once the owner confirmed. Add-only: product_create / customer_create ignore existing ids. */
export function planToOps(plan: ImportPlan): Op[] {
  const ops: Op[] = [];
  for (const product of plan.products) ops.push(makeOp({ type: 'product_create', product }));
  for (const customer of plan.customers) ops.push(makeOp({ type: 'customer_create', customer, txId: newId() }));
  return ops;
}
