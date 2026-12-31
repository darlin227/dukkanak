/**
 * Operation log model.
 *
 * Every change a user makes (sale, purchase, stock adjustment, ...) becomes an
 * immutable "operation" with a unique id. Operations are:
 *   1. applied locally right away (optimistic UI) by `applyOp` below,
 *   2. stored in a persistent outbox,
 *   3. sent to the server (`apply_op` SQL function) which applies the same
 *      logic exactly once per operation id (idempotent).
 *
 * Stock and debt balances are NEVER overwritten: operations only add or
 * subtract, so concurrent changes from several devices all survive.
 *
 * KEEP THIS FILE IN SYNC with supabase/schema.sql (function apply_op).
 */
import { DebtCustomer, DebtTransaction, Product, Sale, ShopSettings } from '../types';

export interface ShopState {
  settings: ShopSettings;
  products: Product[];
  debts: DebtCustomer[];
  sales: Sale[];
  purchases: PurchaseRecord[];
}

export const EMPTY_SETTINGS: ShopSettings = { shopName: 'دكانتك', currency: 'د.ج', phone: '', address: '' };

export const emptyState = (): ShopState => ({
  settings: { ...EMPTY_SETTINGS },
  products: [],
  debts: [],
  sales: [],
  purchases: [],
});

export interface PurchaseRecord {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  costPrice: number;
  note?: string;
  timestamp?: string;
}

export type ProductEditableFields = Partial<
  Pick<Product, 'name' | 'category' | 'price' | 'costPrice' | 'minQuantityAlert' | 'barcode' | 'unit'>
>;

export type OpBody =
  | { type: 'product_create'; product: Product }
  | { type: 'product_update'; productId: string; fields: ProductEditableFields }
  | { type: 'product_delete'; productId: string }
  | { type: 'product_image'; productId: string; imagePath: string }
  | { type: 'stock_adjust'; productId: string; delta: number }
  | { type: 'purchase_create'; purchase: PurchaseRecord }
  | { type: 'sale_create'; sale: Sale; txId: string }
  | { type: 'sale_void'; saleId: string; txId: string }
  | { type: 'customer_create'; customer: { id: string; name: string; phone: string; notes?: string; initialDebt: number }; txId: string }
  | { type: 'debt_payment'; customerId: string; amount: number; note: string; txId: string }
  | { type: 'debt_add'; customerId: string; amount: number; note: string; txId: string }
  | { type: 'debt_settle'; customerId: string; txId: string }
  | { type: 'customer_delete'; customerId: string }
  | { type: 'settings_update'; settings: ShopSettings }
  // Client-side only: uploads a locally stored photo to cloud storage.
  | { type: 'image_upload'; path: string };

export type Op = OpBody & { id: string; ts: string };

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'id_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);

export const makeOp = (body: OpBody, now: Date = new Date()): Op => ({ ...body, id: newId(), ts: now.toISOString() });

const dateOnly = (ts: string) => ts.split('T')[0];

/** Money is rounded to 3 decimals so repeated additions never leave dust like 0.1+0.2. */
export const money = (n: number) => Math.round(n * 1000) / 1000;

/** Oldest first by creation time. Equal times keep their original (insertion) order: Array.sort is stable. */
const byCreated = (a: DebtTransaction, b: DebtTransaction) => {
  const ka = a.createdAt ?? a.date;
  const kb = b.createdAt ?? b.date;
  return ka < kb ? -1 : ka > kb ? 1 : 0;
};

/** Unpaid part of one debt item (an invoice on credit, a manual debt or an opening balance). */
export const itemRemaining = (t: DebtTransaction) => Math.max(0, money(t.amount - (t.paidAmount ?? 0)));

/**
 * Debt accounting rule (mirrored in schema.sql):
 *   customer.totalDebt = sum of itemRemaining() over all NON-cancelled debt items.
 * A payment is applied to the OLDEST unpaid debt items first (FIFO) and the amount applied to each item
 * is stored in that item's paidAmount. So the system always knows exactly how much of every invoice is paid,
 * and nothing is guessed when an invoice is cancelled.
 */
const allocatePayment = (txs: DebtTransaction[], amount: number): DebtTransaction[] => {
  let left = money(amount);
  const take = new Map<string, number>();
  // txs is stored newest-first, so reverse it to get insertion order (oldest first) before the stable sort
  const open = [...txs].reverse().filter((t) => t.type === 'debt_added' && !t.voided).sort(byCreated);
  for (const t of open) {
    if (left <= 0) break;
    const rem = itemRemaining(t);
    if (rem <= 0) continue;
    const used = Math.min(rem, left);
    take.set(t.id, used);
    left = money(left - used);
  }
  if (take.size === 0) return txs;
  return txs.map((t) => (take.has(t.id) ? { ...t, paidAmount: money((t.paidAmount ?? 0) + take.get(t.id)!) } : t));
};

/** For the UI: how much of a credit invoice is paid / still unpaid. Null when the sale has no debt item. */
export function invoiceDebtInfo(debts: DebtCustomer[], saleId: string) {
  for (const c of debts) {
    const item = c.transactions.find((t) => t.type === 'debt_added' && t.saleId === saleId);
    if (item) return { customerId: c.id, amount: item.amount, paid: item.paidAmount ?? 0, unpaid: itemRemaining(item), voided: !!item.voided };
  }
  return null;
}

export const voidNote = (invoice: string, paid: number) =>
  `إلغاء الفاتورة ${invoice}` + (paid > 0 ? ` — المدفوع سابقاً ${paid} يبقى مسجلاً كدفعة مستلمة` : '');

const saleNote = (sale: Sale) => 'شراء: ' + sale.items.map((i) => `${i.quantity} × ${i.productName}`).join('، ');

const mapProduct = (state: ShopState, id: string, fn: (p: Product) => Product): ShopState => {
  if (!state.products.some((p) => p.id === id)) return state;
  return { ...state, products: state.products.map((p) => (p.id === id ? fn(p) : p)) };
};

const mapCustomer = (state: ShopState, id: string, fn: (c: DebtCustomer) => DebtCustomer): ShopState => {
  if (!state.debts.some((c) => c.id === id)) return state;
  return { ...state, debts: state.debts.map((c) => (c.id === id ? fn(c) : c)) };
};

const pushTx = (c: DebtCustomer, tx: DebtTransaction, newTotal: number, ts: string, txs: DebtTransaction[] = c.transactions): DebtCustomer => ({
  ...c,
  totalDebt: newTotal,
  lastActivityAt: ts,
  transactions: [{ ...tx, createdAt: ts }, ...txs],
});

/** Pure, deterministic reducer. Never throws; unknown / already-applied ops are no-ops. */
export function applyOp(state: ShopState, op: Op): ShopState {
  switch (op.type) {
    case 'product_create': {
      if (state.products.some((p) => p.id === op.product.id)) return state;
      return { ...state, products: [{ ...op.product, updatedAt: op.ts }, ...state.products] };
    }

    case 'product_update':
      return mapProduct(state, op.productId, (p) => ({ ...p, ...op.fields, updatedAt: op.ts }));

    case 'product_delete':
      return { ...state, products: state.products.filter((p) => p.id !== op.productId) };

    case 'product_image':
      return mapProduct(state, op.productId, (p) => ({ ...p, imagePath: op.imagePath, updatedAt: op.ts }));

    case 'stock_adjust':
      return mapProduct(state, op.productId, (p) => ({ ...p, quantity: p.quantity + op.delta, updatedAt: op.ts }));

    case 'purchase_create': {
      const pu = op.purchase;
      const updated = mapProduct(state, pu.productId, (p) => ({
        ...p,
        quantity: p.quantity + pu.quantity,
        costPrice: pu.costPrice > 0 ? pu.costPrice : p.costPrice,
        updatedAt: op.ts,
      }));
      const purchases = state.purchases ?? [];
      if (updated === state || purchases.some((item) => item.id === pu.id)) return { ...updated, purchases };
      return { ...updated, purchases: [{ ...pu, timestamp: op.ts }, ...purchases] };
    }

    case 'sale_create': {
      const sale = op.sale;
      if (state.sales.some((s) => s.id === sale.id)) return state;
      let next: ShopState = { ...state, sales: [{ ...sale, status: 'active' }, ...state.sales] };

      // Stock is only ever decreased by the sold quantity (it may become negative on purpose).
      for (const item of sale.items) {
        next = mapProduct(next, item.productId, (p) => ({ ...p, quantity: p.quantity - item.quantity, updatedAt: op.ts }));
      }

      if (sale.paymentType === 'debt' && sale.customerId) {
        const cid = sale.customerId;
        if (!next.debts.some((c) => c.id === cid)) {
          const fresh: DebtCustomer = {
            id: cid,
            name: (sale.customerName || 'زبون').trim(),
            phone: '',
            totalDebt: 0,
            transactions: [],
            createdAt: op.ts,
            lastActivityAt: op.ts,
          };
          next = { ...next, debts: [fresh, ...next.debts] };
        }
        next = mapCustomer(next, cid, (c) => {
          const total = money(c.totalDebt + sale.totalAmount);
          const tx: DebtTransaction = {
            id: op.txId,
            date: dateOnly(op.ts),
            type: 'debt_added',
            amount: sale.totalAmount,
            remainingAfter: total,
            note: saleNote(sale),
            saleId: sale.id,
            paidAmount: 0,
          };
          return pushTx(c, tx, total, op.ts);
        });
      }
      return next;
    }

    case 'sale_void': {
      const sale = state.sales.find((s) => s.id === op.saleId);
      // Already cancelled (or unknown) => nothing to reverse. This is what prevents double reversal.
      if (!sale || sale.status === 'void') return state;
      let next: ShopState = {
        ...state,
        sales: state.sales.map((s) => (s.id === sale.id ? { ...s, status: 'void', voidedAt: op.ts } : s)),
      };
      for (const item of sale.items) {
        next = mapProduct(next, item.productId, (p) => ({ ...p, quantity: p.quantity + item.quantity, updatedAt: op.ts }));
      }
      if (sale.paymentType === 'debt' && sale.customerId) {
        next = mapCustomer(next, sale.customerId, (c) => {
          const item = c.transactions.find((t) => t.type === 'debt_added' && t.saleId === sale.id);
          if (!item || item.voided) return c;
          // Only the UNPAID part of THIS invoice is taken back. What the customer already paid on it stays
          // recorded as a received payment (the shop owner returns that money to the customer if needed).
          const paid = item.paidAmount ?? 0;
          const reduce = Math.min(itemRemaining(item), c.totalDebt);
          const total = money(c.totalDebt - reduce);
          const tx: DebtTransaction = {
            id: op.txId,
            date: dateOnly(op.ts),
            type: 'debt_voided',
            amount: reduce,
            remainingAfter: total,
            note: voidNote(sale.invoiceNumber, paid),
            saleId: sale.id,
          };
          const txs = c.transactions.map((t) => (t.id === item.id ? { ...t, voided: true } : t));
          return pushTx(c, tx, total, op.ts, txs);
        });
      }
      return next;
    }

    case 'customer_create': {
      const c = op.customer;
      if (state.debts.some((d) => d.id === c.id)) return state;
      const initial = c.initialDebt || 0;
      const fresh: DebtCustomer = {
        id: c.id,
        name: c.name.trim(),
        phone: c.phone.trim(),
        notes: c.notes,
        totalDebt: initial,
        createdAt: op.ts,
        lastActivityAt: op.ts,
        transactions:
          initial > 0
            ? [{ id: op.txId, date: dateOnly(op.ts), type: 'debt_added', amount: initial, remainingAfter: initial, note: 'رصيد سابق / افتتاح الحساب', createdAt: op.ts, paidAmount: 0 }]
            : [],
      };
      return { ...state, debts: [fresh, ...state.debts] };
    }

    case 'debt_payment':
      return mapCustomer(state, op.customerId, (c) => {
        const total = Math.max(0, money(c.totalDebt - op.amount));
        const tx: DebtTransaction = { id: op.txId, date: dateOnly(op.ts), type: 'payment_made', amount: op.amount, remainingAfter: total, note: op.note || 'تسديد دفعة نقدية' };
        return pushTx(c, tx, total, op.ts, allocatePayment(c.transactions, op.amount));
      });

    case 'debt_add':
      return mapCustomer(state, op.customerId, (c) => {
        const total = money(c.totalDebt + op.amount);
        const tx: DebtTransaction = { id: op.txId, date: dateOnly(op.ts), type: 'debt_added', amount: op.amount, remainingAfter: total, note: op.note || 'إضافة دين جديد بالدفتر', paidAmount: 0 };
        return pushTx(c, tx, total, op.ts);
      });

    case 'debt_settle':
      return mapCustomer(state, op.customerId, (c) => {
        const tx: DebtTransaction = { id: op.txId, date: dateOnly(op.ts), type: 'payment_made', amount: c.totalDebt, remainingAfter: 0, note: 'تسديد كامل الحساب (خالص)' };
        return pushTx(c, tx, 0, op.ts, allocatePayment(c.transactions, c.totalDebt));
      });

    case 'customer_delete':
      return { ...state, debts: state.debts.filter((c) => c.id !== op.customerId) };

    case 'settings_update':
      return { ...state, settings: { ...op.settings } };

    case 'image_upload':
      return state;

    default:
      return state;
  }
}

export const applyOps = (base: ShopState, ops: Op[]): ShopState => ops.reduce(applyOp, base);

/** Products whose stock went below zero (e.g. two offline devices sold the same last items). */
export const negativeStockProducts = (products: Product[]): Product[] => products.filter((p) => p.quantity < 0);
