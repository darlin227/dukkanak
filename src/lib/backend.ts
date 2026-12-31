import { SupabaseClient } from '@supabase/supabase-js';
import { DebtCustomer, DebtTransaction, Product, Sale, ShopSettings } from '../types';
import { emptyState, EMPTY_SETTINGS, Op, ShopState, PurchaseRecord } from './ops';
import { Backend, SyncError } from './syncEngine';

export const IMAGE_BUCKET = 'product-images';

/** Turn a Supabase/PostgREST/fetch error into a retry-or-not decision. */
export function classifyError(err: any, status?: number): SyncError {
  const msg = String(err?.message ?? err ?? 'error');
  const st = Number(status ?? err?.status ?? err?.statusCode ?? 0);
  const code = String(err?.code ?? '');
  if (code === 'PGRST301' || code === '28000' || st === 401 || /jwt|not authenticated/i.test(msg)) return new SyncError('auth', msg);
  if (st === 403 && !code) return new SyncError('auth', msg);
  // No HTTP status / SQL code => the request never completed (offline, DNS, CORS, timeout).
  if (!st && !code) return new SyncError('network', msg);
  if (st >= 500 || st === 408 || st === 429) return new SyncError('network', msg);
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return new SyncError('network', msg);
  return new SyncError('permanent', msg);
}

const PAGE = 1000; // Supabase returns at most 1000 rows per request, so we page.

async function fetchAll(sb: SupabaseClient, table: string, build: (q: any) => any): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error, status } = await build(sb.from(table).select('*')).range(from, from + PAGE - 1);
    if (error) throw classifyError(error, status);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

const num = (v: any) => (v === null || v === undefined ? 0 : Number(v));

export function createSupabaseBackend(sb: SupabaseClient, userId: string): Backend {
  return {
    async applyOp(op: Op) {
      let res;
      try {
        res = await sb.rpc('apply_op', { p: op });
      } catch (e) {
        throw classifyError(e);
      }
      if (res.error) throw classifyError(res.error, res.status);
    },

    async uploadImage(path: string, blob: Blob) {
      try {
        const { error } = await sb.storage.from(IMAGE_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: true });
        if (error) throw classifyError(error, (error as any).statusCode ? Number((error as any).statusCode) : undefined);
      } catch (e) {
        if (e instanceof SyncError) throw e;
        throw classifyError(e);
      }
    },

    async fetchSnapshot(): Promise<ShopState> {
      try {
        const [prodRows, custRows, txRows, saleRows, purchaseRows, settingsRes] = await Promise.all([
          fetchAll(sb, 'products', (q) => q.eq('deleted', false).order('created_at', { ascending: false }).order('id')),
          fetchAll(sb, 'customers', (q) => q.eq('deleted', false).order('created_at', { ascending: false }).order('id')),
          fetchAll(sb, 'debt_transactions', (q) => q.order('created_at', { ascending: false }).order('seq', { ascending: false })),
          fetchAll(sb, 'sales', (q) => q.order('ts', { ascending: false }).order('id')),
          fetchAll(sb, 'purchases', (q) => q.order('ts', { ascending: false }).order('id')),
          sb.from('shop_settings').select('*').eq('shop_id', userId).maybeSingle(),
        ]);
        if (settingsRes.error) throw classifyError(settingsRes.error, settingsRes.status);

        const products: Product[] = prodRows.map((r) => ({
          id: r.id,
          name: r.name,
          category: r.category,
          price: num(r.price),
          costPrice: num(r.cost_price),
          quantity: num(r.quantity),
          minQuantityAlert: num(r.min_quantity_alert),
          barcode: r.barcode ?? undefined,
          unit: r.unit,
          imagePath: r.image_path ?? undefined,
          updatedAt: r.updated_at,
        }));

        const txByCustomer = new Map<string, DebtTransaction[]>();
        for (const t of txRows) {
          const list = txByCustomer.get(t.customer_id) ?? [];
          list.push({
            id: t.id,
            date: t.date,
            type: t.type,
            amount: num(t.amount),
            remainingAfter: num(t.remaining_after),
            note: t.note,
            saleId: t.sale_id ?? undefined,
            createdAt: t.created_at,
            paidAmount: t.type === 'debt_added' ? num(t.paid_amount) : undefined,
            voided: t.type === 'debt_added' ? !!t.voided : undefined,
          });
          txByCustomer.set(t.customer_id, list);
        }

        const debts: DebtCustomer[] = custRows.map((r) => ({
          id: r.id,
          name: r.name,
          phone: r.phone,
          notes: r.notes ?? undefined,
          totalDebt: num(r.total_debt),
          createdAt: r.created_at,
          lastActivityAt: r.last_activity_at,
          transactions: txByCustomer.get(r.id) ?? [],
        }));

        const sales: Sale[] = saleRows.map((r) => ({
          id: r.id,
          invoiceNumber: r.invoice_number,
          timestamp: r.ts,
          items: r.items ?? [],
          totalAmount: num(r.total_amount),
          totalCost: num(r.total_cost),
          profit: num(r.profit),
          paymentType: r.payment_type,
          customerId: r.customer_id ?? undefined,
          customerName: r.customer_name ?? undefined,
          notes: r.notes ?? undefined,
          status: r.status,
          voidedAt: r.voided_at ?? undefined,
        }));

        const purchases: PurchaseRecord[] = purchaseRows.map((r) => ({
          id: r.id,
          productId: r.product_id,
          productName: r.product_name,
          quantity: num(r.quantity),
          costPrice: num(r.cost_price),
          note: r.note ?? undefined,
          timestamp: r.ts,
        }));

        const s = settingsRes.data;
        const settings: ShopSettings = s
          ? { shopName: s.shop_name, currency: s.currency, phone: s.phone, address: s.address }
          : { ...EMPTY_SETTINGS };

        return { ...emptyState(), settings, products, debts, sales, purchases };
      } catch (e) {
        if (e instanceof SyncError) throw e;
        throw classifyError(e);
      }
    },
  };
}
