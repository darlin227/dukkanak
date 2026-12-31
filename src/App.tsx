import React, { useState, useEffect } from 'react';
import { Product, Sale, ShopSettings, ActiveTab, ShopAccount } from './types';
import { Header } from './components/Header';
import { RecordSale } from './components/RecordSale';
import { Inventory } from './components/Inventory';
import { Debts } from './components/Debts';
import { MonthlyReport } from './components/MonthlyReport';
import { ReceiptModal } from './components/ReceiptModal';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { ShareShopModal } from './components/ShareShopModal';
import { RestoreBackupModal } from './components/RestoreBackupModal';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useShop } from './hooks/useShop';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { SessionUser, changePassword, restoreSession, signIn, signOut, signUp } from './lib/auth';
import { clearCachedUser, readCachedUser, writeCachedUser } from './lib/cachedAuth';
import { makeOp, newId, negativeStockProducts, ProductEditableFields, Op } from './lib/ops';
import { newImagePath } from './lib/imageUtils';
import { describeBlob } from './lib/imageMatch';
import { kv } from './lib/services';

type AuthState = 'loading' | 'signed_out' | 'signed_in';

export default function App() {
  // --------------------------------------------------------------------------
  // Authentication (Supabase Auth, session is kept on the device until logout)
  // --------------------------------------------------------------------------
  const [authState, setAuthState] = useState<AuthState>('loading');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try { return localStorage.getItem('dukkanak-theme') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
  });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try { localStorage.setItem('dukkanak-theme', theme); } catch { /* storage may be unavailable */ }
  }, [theme]);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isOnline, setIsOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  // Settings of a brand-new shop, saved as soon as the shop data engine is ready.
  const [pendingInitialSettings, setPendingInitialSettings] = useState<ShopSettings | null>(null);

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthState('signed_out');
      return;
    }
    let alive = true;
    (async () => {
      const TIMEOUT = 'timeout' as const;
      let result: SessionUser | null | typeof TIMEOUT = null;
      try {
        result = await Promise.race([restoreSession(), new Promise<typeof TIMEOUT>((r) => setTimeout(() => r(TIMEOUT), 4000))]);
      } catch {
        result = TIMEOUT;
      }
      if (!alive) return;
      if (result && result !== TIMEOUT) {
        writeCachedUser({ id: result.id, username: result.username });
        setUser(result);
        setAuthState('signed_in');
        return;
      }
      // No readable session. If we are offline (or the check timed out) and this device knows the last
      // user, open the app from the local copy so the shop can keep working. Sync resumes automatically.
      const cached = readCachedUser();
      if (cached && (result === TIMEOUT || !navigator.onLine)) {
        setUser(cached);
        setAuthState('signed_in');
      } else {
        setAuthState('signed_out');
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setAuthState('signed_out');
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleLogin = async (username: string, password: string): Promise<string | null> => {
    const res = await signIn(username, password);
    if (!res.user) return res.error || 'تعذر تسجيل الدخول.';
    const u = { id: res.user.id, username: res.user.username || username };
    writeCachedUser(u);
    setUser(u);
    setAuthState('signed_in');
    return null;
  };

  const handleRegisterShop = async (data: {
    shopName: string;
    username: string;
    password: string;
    currency: string;
    phone: string;
    address: string;
  }): Promise<string | null> => {
    const res = await signUp(data.username, data.password);
    if (!res.user) return res.error || 'تعذر إنشاء الحساب.';
    const u = { id: res.user.id, username: res.user.username || data.username };
    writeCachedUser(u);
    setPendingInitialSettings({ shopName: data.shopName, currency: data.currency, phone: data.phone, address: data.address });
    setUser(u);
    setAuthState('signed_in');
    return null;
  };

  const handleUpdatePassword = (newPassword: string) => changePassword(newPassword);

  // --------------------------------------------------------------------------
  // Shop data: cloud + on-device copy + queue of offline changes
  // --------------------------------------------------------------------------
  const shop = useShop(authState === 'signed_in' && user ? user.id : null);
  const { products, debts, sales, settings } = shop.state;
  const purchases = shop.state.purchases ?? [];

  // Every user action goes through here. It is rejected (with a clear Arabic message) if start-up is not finished
  // or if the device could not store the operation, so nothing is ever silently lost.
  const send = (op: Op): Promise<void> =>
    shop.dispatch(op).catch(() => {
      alert('تعذر حفظ العملية على هذا الجهاز. انتظر قليلاً حتى يكتمل التحميل ثم حاول مرة أخرى.');
    });

  useEffect(() => {
    if (shop.ready && pendingInitialSettings) {
      void send(makeOp({ type: 'settings_update', settings: pendingInitialSettings }));
      setPendingInitialSettings(null);
    }
  }, [shop.ready, pendingInitialSettings]);

  const activeAccount: ShopAccount | null = user ? { id: user.id, shopName: settings.shopName, username: user.username } : null;
  const currentShopId = user?.id || '';

  const handleLogout = async () => {
    const msg =
      shop.pending > 0
        ? `يوجد ${shop.pending} عملية لم تتم مزامنتها بعد. سيتم الاحتفاظ بها على هذا الجهاز ومزامنتها عند الدخول بنفس الحساب.\n\nهل تريد تسجيل الخروج؟`
        : 'هل تريد تسجيل الخروج من هذا الحساب على هذا الجهاز؟';
    if (!confirm(msg)) return;
    await signOut();
    clearCachedUser();
    setUser(null);
    setAuthState('signed_out');
    setActiveTab('record_sale');
  };

  // Session expired / revoked while the app is open: back to the login screen (nothing is lost).
  const handleRelogin = async () => {
    await signOut();
    setUser(null);
    setAuthState('signed_out');
  };

  // --------------------------------------------------------------------------
  // Navigation & Modals State
  // --------------------------------------------------------------------------
  const [activeTab, setActiveTab] = useState<ActiveTab>('record_sale');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedReceiptSale, setSelectedReceiptSale] = useState<Sale | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isRestoreOpen, setIsRestoreOpen] = useState(false);
  const [isInventoryAddOpen, setIsInventoryAddOpen] = useState(false);
  const [isDebtsAddOpen, setIsDebtsAddOpen] = useState(false);

  // Calculations for Badges
  const activeDebtsCount = debts.filter((d) => d.totalDebt > 0).length;
  const lowStockCount = products.filter((p) => p.quantity <= (p.minQuantityAlert || 5)).length;
  const negativeStock = negativeStockProducts(products);

  // --------------------------------------------------------------------------
  // Direct Sale Recording Handler (Single Page: Product + Quantity + Auto Date)
  // Every handler below only creates an "operation"; it is applied on screen immediately,
  // saved on the device, and synchronized to the cloud when possible (see lib/syncEngine.ts).
  // --------------------------------------------------------------------------
  const handleRecordSale = (data: {
    productName: string;
    quantity: number;
    unitPrice: number;
    paymentType: 'cash' | 'debt';
    customerId?: string;
    customerName?: string;
    notes?: string;
    matchedProductId?: string;
  }) => {
    const totalAmount = data.quantity * data.unitPrice;
    const nowIso = new Date().toISOString();
    const invoiceNumber = `INV-${Date.now().toString().slice(-5)}`;

    const matchedProduct = data.matchedProductId
      ? products.find((p) => p.id === data.matchedProductId)
      : products.find((p) => p.name.trim().toLowerCase() === data.productName.trim().toLowerCase());

    const costPrice = matchedProduct?.costPrice || 0;
    const totalCost = costPrice * data.quantity;
    const profit = totalAmount - totalCost;

    // Debt sale: find the customer (or give a brand-new one an id; the cloud creates it on sync).
    let customerId: string | undefined;
    let customerName: string | undefined = data.customerName;
    if (data.paymentType === 'debt' && data.customerName) {
      const target = data.customerId
        ? debts.find((c) => c.id === data.customerId)
        : debts.find((c) => c.name.trim().toLowerCase() === data.customerName?.trim().toLowerCase());
      customerId = target?.id ?? newId();
      customerName = target?.name ?? data.customerName.trim();
    }

    const newSale: Sale = {
      id: newId(),
      invoiceNumber,
      timestamp: nowIso,
      items: [
        {
          productId: matchedProduct?.id || `custom_${newId()}`,
          productName: data.productName,
          quantity: data.quantity,
          unitPrice: data.unitPrice,
          costPrice,
          subtotal: totalAmount,
        },
      ],
      totalAmount,
      totalCost,
      profit,
      paymentType: data.paymentType,
      customerId,
      customerName,
      notes: data.notes,
      status: 'active',
    };

    void send(makeOp({ type: 'sale_create', sale: newSale, txId: newId() }));
  };

  // Cancel (void) instead of delete: stock and customer debt are corrected exactly once, history is kept.
  const handleVoidSale = (saleId: string) => {
    void send(makeOp({ type: 'sale_void', saleId, txId: newId() }));
  };

  // --------------------------------------------------------------------------
  // Inventory Handlers
  // --------------------------------------------------------------------------
  const attachImage = async (productId: string, blob: Blob) => {
    if (!user) return;
    const path = newImagePath(user.id, productId);
    await shop.saveLocalImage(path, blob); // stored on the device first: visible now, uploaded when online
    try {
      await kv.set(`desc:${path}`, await describeBlob(blob));
    } catch {
      /* matching info is optional */
    }
    await send(makeOp({ type: 'image_upload', path }));
    await send(makeOp({ type: 'product_image', productId, imagePath: path }));
  };

  const handleAddProduct = async (newProd: Omit<Product, 'id' | 'updatedAt'>, image?: Blob | null) => {
    const product: Product = { ...newProd, id: newId(), updatedAt: new Date().toISOString() };
    await send(makeOp({ type: 'product_create', product }));
    if (image) await attachImage(product.id, image);
  };

  const handleUpdateProduct = async (updated: Product, image?: Blob | null) => {
    const existing = products.find((p) => p.id === updated.id);
    if (!existing) return;

    // Only changed fields are sent, so edits from two devices to different fields do not collide.
    const fields: ProductEditableFields = {};
    if (updated.name !== existing.name) fields.name = updated.name;
    if (updated.category !== existing.category) fields.category = updated.category;
    if (updated.price !== existing.price) fields.price = updated.price;
    if (updated.costPrice !== existing.costPrice) fields.costPrice = updated.costPrice;
    if (updated.minQuantityAlert !== existing.minQuantityAlert) fields.minQuantityAlert = updated.minQuantityAlert;
    if ((updated.barcode || '') !== (existing.barcode || '')) fields.barcode = updated.barcode || '';
    if (updated.unit !== existing.unit) fields.unit = updated.unit;
    if (Object.keys(fields).length > 0) {
      await send(makeOp({ type: 'product_update', productId: existing.id, fields }));
    }

    // A changed quantity is recorded as an adjustment (+/-), never as an overwrite.
    const delta = updated.quantity - existing.quantity;
    if (delta !== 0) await send(makeOp({ type: 'stock_adjust', productId: existing.id, delta }));

    if (image) await attachImage(existing.id, image);
  };

  const handleDeleteProduct = (id: string) => {
    void send(makeOp({ type: 'product_delete', productId: id }));
  };

  const handleQuickStockChange = (id: string, delta: number) => {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    if (delta < 0 && p.quantity + delta < 0) return; // the "-" button never pushes stock below zero
    void send(makeOp({ type: 'stock_adjust', productId: id, delta }));
  };

  const handleRecordPurchase = (data: { productId: string; quantity: number; costPrice: number; note?: string }) => {
    const p = products.find((x) => x.id === data.productId);
    if (!p) return;
    void send(
      makeOp({
        type: 'purchase_create',
        purchase: { id: newId(), productId: p.id, productName: p.name, quantity: data.quantity, costPrice: data.costPrice, note: data.note, timestamp: new Date().toISOString() },
      })
    );
  };

  // --------------------------------------------------------------------------
  // Debts Notebook Handlers
  // --------------------------------------------------------------------------
  const handleAddCustomer = (customerData: { name: string; phone: string; initialDebt: number; notes: string }) => {
    void send(
      makeOp({
        type: 'customer_create',
        customer: {
          id: newId(),
          name: customerData.name,
          phone: customerData.phone,
          notes: customerData.notes,
          initialDebt: customerData.initialDebt || 0,
        },
        txId: newId(),
      })
    );
  };

  const handleRecordPayment = (customerId: string, amount: number, note: string) => {
    void send(makeOp({ type: 'debt_payment', customerId, amount, note, txId: newId() }));
  };

  const handleAddDebtTransaction = (customerId: string, amount: number, note: string) => {
    void send(makeOp({ type: 'debt_add', customerId, amount, note, txId: newId() }));
  };

  const handleSettleFullDebt = (customerId: string) => {
    void send(makeOp({ type: 'debt_settle', customerId, txId: newId() }));
  };

  const handleDeleteCustomer = (customerId: string) => {
    void send(makeOp({ type: 'customer_delete', customerId }));
    if (selectedCustomerId === customerId) {
      setSelectedCustomerId(null);
    }
  };

  const handleSaveSettings = (s: ShopSettings) => {
    void send(makeOp({ type: 'settings_update', settings: s }));
  };

  // --------------------------------------------------------------------------
  // Backup (download only: the real data lives in the cloud and on every device)
  // --------------------------------------------------------------------------
  const handleExportBackup = () => {
    const workbook = [
      { name: 'المنتجات', rows: [
        ['معرّف المنتج','اسم المنتج','التصنيف','سعر البيع','تكلفة الوحدة','الكمية','حد التنبيه','الباركود','الوحدة'],
        ...products.map(p => [p.id,p.name,p.category,p.price,p.costPrice,p.quantity,p.minQuantityAlert,p.barcode || '',p.unit])
      ]},
      { name: 'الزبائن والديون', rows: [
        ['معرّف الزبون','اسم الزبون','الهاتف','إجمالي الدين','ملاحظات'],
        ...debts.map(d => [d.id,d.name,d.phone,d.totalDebt,d.notes || ''])
      ]},
      { name: 'حركات الديون', rows: [
        ['الزبون','التاريخ','الوقت','نوع الحركة','المبلغ','المدفوع','المتبقي بعد الحركة','ملاحظات'],
        ...debts.flatMap(d => d.transactions.map(tx => [d.name,tx.createdAt ? new Date(tx.createdAt).toLocaleDateString('en-GB') : tx.date,tx.createdAt ? new Date(tx.createdAt).toLocaleTimeString('en-GB') : '',tx.type,tx.amount,tx.paidAmount || 0,tx.remainingAfter,tx.note || '']))
      ]},
      { name: 'المبيعات', rows: [
        ['رقم الفاتورة','التاريخ','الوقت','المنتجات والكميات','الإجمالي','نوع الدفع','الزبون','الحالة','ملاحظات'],
        ...sales.map(s => [s.invoiceNumber,new Date(s.timestamp).toLocaleDateString('en-GB'),new Date(s.timestamp).toLocaleTimeString('en-GB'),s.items.map(i => `${i.productName} × ${i.quantity}`).join('، '),s.totalAmount,s.paymentType === 'cash' ? 'نقدي' : 'دين',s.customerName || '',s.status || 'active',s.notes || ''])
      ]},
      { name: 'المشتريات', rows: [
        ['المنتج','التاريخ','الوقت','الكمية','تكلفة الوحدة','إجمالي الشراء','ملاحظات'],
        ...purchases.map(p => [p.productName,p.timestamp ? new Date(p.timestamp).toLocaleDateString('en-GB') : '',p.timestamp ? new Date(p.timestamp).toLocaleTimeString('en-GB') : '',p.quantity,p.costPrice,p.quantity*p.costPrice,p.note || ''])
      ]},
      { name: 'بيانات الدكان', rows: [
        ['اسم الدكان','العملة','الهاتف','العنوان'],[settings.shopName,settings.currency,settings.phone,settings.address]
      ]}
    ];
    const esc = (v: unknown) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;');
    const sheets = workbook.map(sheet => `<Worksheet ss:Name="${esc(sheet.name)}"><Table>${sheet.rows.map(row => `<Row>${row.map(value => `<Cell><Data ss:Type="${typeof value === 'number' ? 'Number' : 'String'}">${esc(value)}</Data></Cell>`).join('')}</Row>`).join('')}</Table></Worksheet>`).join('');
    const excelXml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheets}</Workbook>`;
    const blob = new Blob([excelXml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const cleanName = (settings.shopName || 'shop').replace(/\s+/g, '_');
    link.download = `dokkan_${cleanName}_backup_${new Date().toISOString().split('T')[0]}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // --------------------------------------------------------------------------
  // Screens before login
  // --------------------------------------------------------------------------
  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white max-w-lg w-full rounded-3xl p-6 shadow-xl border border-slate-100 space-y-3 text-right">
          <h2 className="font-black text-lg text-slate-900">لم يتم ربط التطبيق بالخادم بعد</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            يجب إضافة بيانات مشروع Supabase المجاني قبل بناء التطبيق (المتغيران VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في ملف .env).
            الخطوات مشروحة في ملف README.md.
          </p>
        </div>
      </div>
    );
  }

  if (authState === 'loading') {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-500 text-sm font-bold">
        جاري التحميل...
      </div>
    );
  }

  if (authState === 'signed_out' || !user) {
    return (
      <div className="min-h-screen bg-slate-100">
        <AuthModal isOpen={true} isOnline={isOnline} onLogin={handleLogin} onRegister={handleRegisterShop} />
      </div>
    );
  }

  // Nothing can be created before the local data and the pending offline operations are fully restored.
  if (shop.loadError) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-xl border border-slate-100 space-y-3 text-right">
          <h2 className="font-black text-lg text-slate-900">تعذر فتح بيانات الجهاز</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            لم يتمكن المتصفح من فتح التخزين المحلي (قد يكون وضع التصفح الخاص مفعلاً). عطّل التصفح الخاص ثم أعد تحميل الصفحة.
          </p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-black text-sm">
            إعادة تحميل الصفحة
          </button>
        </div>
      </div>
    );
  }

  if (!shop.ready) {
    return (
      <div id="loading-shop" className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 mx-auto rounded-full border-4 border-emerald-200 border-t-emerald-600 animate-spin" />
          <p className="text-slate-600 text-sm font-bold">جاري تحميل بيانات الدكان والعمليات المحفوظة على هذا الجهاز...</p>
          <p className="text-slate-400 text-xs">يرجى الانتظار لحظات قبل تسجيل أي عملية</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col font-sans transition-colors duration-200" style={{ backgroundColor: "var(--app-bg)", color: "var(--ink)" }}>
      
      {/* Top Header with Shop Name, Privacy Badge & 4 Pages Navigation */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        settings={settings}
        theme={theme}
        onThemeChange={setTheme}
        currentAccount={activeAccount}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onLogout={handleLogout}
        syncStatus={shop.status}
        pendingCount={shop.pending}
        onSyncNow={shop.syncNow}
        onOpenShare={() => setIsShareModalOpen(true)}
        totalDebtsCount={activeDebtsCount}
        lowStockCount={lowStockCount}
      />

      {/* Main Content Body - 4 Dedicated Professional Tabs */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-8">

        {/* Warnings: expired session / operations that could not sync / negative stock */}
        {shop.status === 'auth_required' && (
          <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex flex-wrap items-center gap-2 text-rose-800 text-xs font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="flex-1">انتهت جلسة الدخول. سجّل الدخول مجدداً لمتابعة المزامنة. بياناتك المحفوظة على هذا الجهاز لن تضيع.</span>
            <button onClick={handleRelogin} className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-black">تسجيل الدخول</button>
          </div>
        )}
        {shop.failed.length > 0 && (
          <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-wrap items-center gap-2 text-amber-900 text-xs font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="flex-1">تعذّرت مزامنة {shop.failed.length} عملية مع الخادم. تم الاحتفاظ بها على هذا الجهاز.</span>
            <button onClick={shop.retryFailed} className="px-3 py-1.5 rounded-xl bg-amber-500 text-white font-black inline-flex items-center gap-1">
              <RefreshCw className="w-3 h-3" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        )}
        {negativeStock.length > 0 && (
          <div id="negative-stock-warning" className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-wrap items-center gap-2 text-amber-900 text-xs font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="flex-1">
              تنبيه: يوجد {negativeStock.length} منتج بكمية سالبة ({negativeStock.slice(0, 3).map((p) => p.name).join('، ')}
              {negativeStock.length > 3 ? '...' : ''}). قد يكون سببها بيع نفس البضاعة من أكثر من جهاز. راجع المخزون وصحّح الكمية.
            </span>
            <button onClick={() => setActiveTab('inventory')} className="px-3 py-1.5 rounded-xl bg-amber-500 text-white font-black">مراجعة المخزون</button>
          </div>
        )}

        
        {/* Page 1: تسجيل المبيعات (المنتج، الكمية، التاريخ التلقائي) */}
        {activeTab === 'record_sale' && (
          <RecordSale
            products={products}
            debts={debts}
            sales={sales}
            currency={settings.currency}
            onRecordSale={handleRecordSale}
            onVoidSale={handleVoidSale}
            onViewReceipt={(sale) => setSelectedReceiptSale(sale)}
          />
        )}

        {/* Page 2: دفتر الديون */}
        {activeTab === 'debts' && (
          <Debts
            debts={debts}
            currency={settings.currency}
            shopName={settings.shopName}
            selectedCustomerId={selectedCustomerId}
            setSelectedCustomerId={setSelectedCustomerId}
            onAddCustomer={handleAddCustomer}
            onRecordPayment={handleRecordPayment}
            onAddDebtTransaction={handleAddDebtTransaction}
            onSettleFullDebt={handleSettleFullDebt}
            onDeleteCustomer={handleDeleteCustomer}
            isAddModalOpen={isDebtsAddOpen}
            setIsAddModalOpen={setIsDebtsAddOpen}
          />
        )}

        {/* Page 3: المخزون والبضائع */}
        {activeTab === 'inventory' && (
          <Inventory
            products={products}
            purchases={purchases}
            currency={settings.currency}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onQuickStockChange={handleQuickStockChange}
            onRecordPurchase={handleRecordPurchase}
            isAddModalOpen={isInventoryAddOpen}
            setIsAddModalOpen={setIsInventoryAddOpen}
          />
        )}

        {/* Page 4: التقرير الشهري الشامل (PDF) */}
        {activeTab === 'monthly_report' && (
          <MonthlyReport
            sales={sales}
            debts={debts}
            products={products}
            settings={settings}
            currency={settings.currency}
          />
        )}
      </main>

      {/* Global Modals */}
      <ReceiptModal
        sale={selectedReceiptSale}
        settings={settings}
        onClose={() => setSelectedReceiptSale(null)}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        theme={theme}
        onThemeChange={setTheme}
        currentAccount={activeAccount}
        onSaveSettings={handleSaveSettings}
        onUpdatePassword={handleUpdatePassword}
        onExportBackup={handleExportBackup}
        onOpenRestore={() => {
          setIsSettingsOpen(false);
          setIsRestoreOpen(true);
        }}
      />

      {isRestoreOpen && (
        <RestoreBackupModal
          products={products}
          debts={debts}
          currency={settings.currency}
          onConfirm={(ops) => shop.dispatchBatch(ops)}
          onClose={() => setIsRestoreOpen(false)}
        />
      )}

      <ShareShopModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        shopName={settings.shopName || 'دكانتك'}
      />

    </div>
  );
}
