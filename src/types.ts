export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  costPrice: number;
  quantity: number;
  minQuantityAlert: number;
  barcode?: string;
  unit: string;
  updatedAt: string;
  /** Storage path of the product photo (Supabase Storage), if any. */
  imagePath?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  subtotal: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  timestamp: string;
  items: SaleItem[];
  totalAmount: number;
  totalCost: number;
  profit: number;
  paymentType: 'cash' | 'debt';
  customerId?: string;
  customerName?: string;
  notes?: string;
  /** 'void' = cancelled sale (kept in history, excluded from totals). Missing means active. */
  status?: 'active' | 'void';
  voidedAt?: string;
}

export interface DebtTransaction {
  id: string;
  date: string;
  type: 'debt_added' | 'payment_made' | 'debt_voided';
  amount: number;
  remainingAfter: number;
  note: string;
  saleId?: string;
  /** Exact creation time (ISO). Payments are allocated to older debts first (FIFO), using this order. */
  createdAt?: string;
  /**
   * Only for type 'debt_added' (an invoice on credit, a manual debt, or an opening balance):
   * how much of this specific debt has already been paid. Remaining = amount - paidAmount.
   */
  paidAmount?: number;
  /** Only for 'debt_added' items: true when the invoice was cancelled (it no longer counts as debt). */
  voided?: boolean;
}

export interface DebtCustomer {
  id: string;
  name: string;
  phone: string;
  totalDebt: number;
  transactions: DebtTransaction[];
  createdAt: string;
  lastActivityAt: string;
  notes?: string;
}

export interface ShopSettings {
  shopName: string;
  currency: string;
  phone: string;
  address: string;
}

export interface ShopAccount {
  id: string;
  shopName: string;
  username: string;
}

export interface ShopData {
  products: Product[];
  debts: DebtCustomer[];
  sales: Sale[];
  settings: ShopSettings;
}

export type ActiveTab = 'record_sale' | 'debts' | 'inventory' | 'monthly_report' | 'pos' | 'dashboard' | 'sales_history';
