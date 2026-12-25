/**
 * Generates a complete, self-contained single-file HTML application
 * containing HTML + Tailwind CDN + Alpine/Vanilla JS + LocalStorage
 * that can run offline without any build steps or node server.
 */
export function generateStandaloneHtml(shopName: string, currency: string): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>${shopName} - إدارة الدكان ونقاط البيع والديون</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Cairo', sans-serif; }
    ::-webkit-scrollbar { width: 5px; height: 5px; }
    ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 9999px; }
    @media print {
      body * { visibility: hidden; }
      #printable-receipt, #printable-receipt * { visibility: visible; }
      #printable-receipt { position: absolute; left: 0; top: 0; width: 100%; }
    }
  </style>
</head>
<body class="bg-slate-100 text-slate-800 min-h-screen pb-20 md:pb-6">

  <!-- Header -->
  <header class="bg-slate-900 text-white shadow-md sticky top-0 z-30">
    <div class="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center font-bold text-xl text-white shadow">
          🏪
        </div>
        <div>
          <h1 class="text-lg font-bold leading-none">${shopName}</h1>
          <span class="text-xs text-emerald-400 flex items-center gap-1 mt-1 font-medium">
            <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> يعمل محلياً بدون إنترنت (LocalStorage)
          </span>
        </div>
      </div>
      <div class="text-xs bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg text-slate-300">
        العملة: <strong class="text-white">${currency}</strong>
      </div>
    </div>
  </header>

  <!-- Navigation Bar -->
  <div class="bg-white border-b border-slate-200 sticky top-14 z-20 shadow-sm">
    <div class="max-w-7xl mx-auto px-4 flex gap-2 overflow-x-auto py-2">
      <button onclick="switchTab('dashboard')" id="tab-btn-dashboard" class="tab-btn px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 bg-emerald-600 text-white shadow-sm">
        📊 لوحة التحكم
      </button>
      <button onclick="switchTab('pos')" id="tab-btn-pos" class="tab-btn px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 bg-slate-100 text-slate-700 hover:bg-slate-200">
        ⚡ البيع السريع (الكاشير)
      </button>
      <button onclick="switchTab('products')" id="tab-btn-products" class="tab-btn px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 bg-slate-100 text-slate-700 hover:bg-slate-200">
        📦 البضائع والمخزون
      </button>
      <button onclick="switchTab('debts')" id="tab-btn-debts" class="tab-btn px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 bg-slate-100 text-slate-700 hover:bg-slate-200">
        📒 دفتر الديون
      </button>
    </div>
  </div>

  <!-- Main Content Container -->
  <main class="max-w-7xl mx-auto px-4 py-6">

    <!-- 1. DASHBOARD -->
    <section id="view-dashboard" class="view-panel space-y-6">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div class="text-slate-500 text-xs font-bold mb-1">إجمالي البضائع المسجلة</div>
          <div id="stat-products-count" class="text-2xl font-black text-slate-800">0 صنف</div>
          <div id="stat-inventory-val" class="text-xs text-emerald-600 font-semibold mt-2">القيمة: 0 ${currency}</div>
        </div>
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div class="text-slate-500 text-xs font-bold mb-1">إجمالي ديون الزبائن</div>
          <div id="stat-total-debts" class="text-2xl font-black text-rose-600">0 ${currency}</div>
          <div id="stat-debtors-count" class="text-xs text-slate-500 font-semibold mt-2">0 زبائن عليهم مستحقات</div>
        </div>
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div class="text-slate-500 text-xs font-bold mb-1">مبيعات اليوم</div>
          <div id="stat-today-sales" class="text-2xl font-black text-emerald-700">0 ${currency}</div>
          <div id="stat-sales-count" class="text-xs text-slate-500 font-semibold mt-2">0 عمليات بيع اليوم</div>
        </div>
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div class="text-slate-500 text-xs font-bold mb-1">تنبيهات نقص المخزون</div>
          <div id="stat-low-stock-count" class="text-2xl font-black text-amber-600">0 أصناف</div>
          <div class="text-xs text-amber-600 font-semibold mt-2">تحتاج لإعادة تزويد</div>
        </div>
      </div>

      <!-- Fast Action Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button onclick="switchTab('pos')" class="p-5 bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-2xl shadow-sm text-right flex items-center justify-between hover:opacity-95">
          <div>
            <h3 class="text-lg font-bold">بدء عملية بيع فورية</h3>
            <p class="text-xs text-emerald-100 mt-1">اختيار البضاعة وحساب المجموع والخصم فوراً</p>
          </div>
          <span class="text-3xl">🛒</span>
        </button>
        <button onclick="switchTab('debts')" class="p-5 bg-gradient-to-br from-indigo-900 to-slate-800 text-white rounded-2xl shadow-sm text-right flex items-center justify-between hover:opacity-95">
          <div>
            <h3 class="text-lg font-bold">فتح دفتر الديون</h3>
            <p class="text-xs text-slate-300 mt-1">تسديد فوري أو إضافة دين لزبون</p>
          </div>
          <span class="text-3xl">📖</span>
        </button>
        <button onclick="switchTab('products')" class="p-5 bg-white border border-slate-200 text-slate-800 rounded-2xl shadow-sm text-right flex items-center justify-between hover:bg-slate-50">
          <div>
            <h3 class="text-lg font-bold">إدارة المخزن والأسعار</h3>
            <p class="text-xs text-slate-500 mt-1">إضافة سلعة جديدة وتعديل الكميات</p>
          </div>
          <span class="text-3xl">📦</span>
        </button>
      </div>

      <!-- Recent Debtors & Low stock preview -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div class="flex items-center justify-between mb-4">
            <h3 class="font-bold text-base text-slate-800">أبرز الديون المتبقية</h3>
            <button onclick="switchTab('debts')" class="text-xs text-emerald-600 font-bold hover:underline">عرض الكل</button>
          </div>
          <div id="dashboard-debtors-list" class="space-y-2"></div>
        </div>
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div class="flex items-center justify-between mb-4">
            <h3 class="font-bold text-base text-slate-800">أصناف أوشكت على النفاد</h3>
            <button onclick="switchTab('products')" class="text-xs text-emerald-600 font-bold hover:underline">المخزون</button>
          </div>
          <div id="dashboard-low-stock-list" class="space-y-2"></div>
        </div>
      </div>
    </section>

    <!-- 2. POS / FAST SALE -->
    <section id="view-pos" class="view-panel hidden">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Products selection -->
        <div class="lg:col-span-7 space-y-4">
          <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex gap-2">
            <input type="text" id="pos-search" oninput="renderPosProducts()" placeholder="🔍 ابحث عن منتج بالاسم أو الباركود..." class="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
          </div>
          <div id="pos-products-grid" class="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[550px] overflow-y-auto p-1"></div>
        </div>

        <!-- Cart Panel -->
        <div class="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-full min-h-[500px]">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 class="font-black text-slate-800 text-base">🛒 سلة المشتريات</h3>
            <button onclick="clearCart()" class="text-xs text-rose-600 font-bold hover:underline">تفريغ السلة</button>
          </div>
          
          <div id="pos-cart-items" class="flex-1 overflow-y-auto py-3 space-y-2 max-h-[320px]"></div>

          <div class="pt-4 border-t border-slate-100 space-y-3 mt-auto">
            <div class="flex items-center justify-between text-slate-600 text-sm">
              <span>المجموع الكلي:</span>
              <span id="pos-cart-total" class="text-2xl font-black text-emerald-700">0.00 ${currency}</span>
            </div>

            <div class="grid grid-cols-2 gap-2 pt-2">
              <button onclick="checkoutSale('cash')" class="py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-sm text-sm flex items-center justify-center gap-2">
                💵 دفع كاش (نقدي)
              </button>
              <button onclick="openDebtSaleModal()" class="py-3 bg-slate-800 hover:bg-slate-900 text-white font-black rounded-xl shadow-sm text-sm flex items-center justify-center gap-2">
                📝 تسجيل كدين
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. PRODUCTS & INVENTORY -->
    <section id="view-products" class="view-panel hidden space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <input type="text" id="inventory-search" oninput="renderInventory()" placeholder="🔍 ابحث في المخزن باسم السلعة أو التصنيف..." class="px-4 py-2.5 rounded-xl border border-slate-200 text-sm w-full sm:w-72 focus:outline-none focus:ring-2 focus:ring-emerald-500">
        <button onclick="openAddProductModal()" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm shadow-sm flex items-center justify-center gap-2 shrink-0">
          ➕ إضافة منتج جديد
        </button>
      </div>

      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-right text-sm">
            <thead class="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
              <tr>
                <th class="p-3.5">المنتج</th>
                <th class="p-3.5">التصنيف</th>
                <th class="p-3.5">سعر البيع</th>
                <th class="p-3.5">الكمية</th>
                <th class="p-3.5">الحالة</th>
                <th class="p-3.5 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody id="inventory-table-body" class="divide-y divide-slate-100"></tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- 4. DEBTS LEDGER -->
    <section id="view-debts" class="view-panel hidden space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <input type="text" id="debt-search" oninput="renderDebtsList()" placeholder="⚡ بحث سريع وفوري باسم الزبون أو الهاتف..." class="px-4 py-2.5 rounded-xl border border-slate-200 text-sm w-full sm:w-80 focus:outline-none focus:ring-2 focus:ring-emerald-500">
        <button onclick="openAddCustomerModal()" class="px-5 py-2.5 bg-slate-900 hover:bg-black text-white font-bold rounded-xl text-sm shadow-sm flex items-center justify-center gap-2 shrink-0">
          👤 تسجيل زبون أو دين جديد
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-12 gap-6">
        <!-- Customers list -->
        <div class="md:col-span-5 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <h3 class="font-bold text-slate-800 text-sm mb-3">قائمة الزبائن والديون</h3>
          <div id="debts-customers-list" class="space-y-2 max-h-[600px] overflow-y-auto"></div>
        </div>

        <!-- Customer detail ledger -->
        <div class="md:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm" id="customer-ledger-container">
          <div class="text-center py-12 text-slate-400">
            <span class="text-4xl block mb-2">👈</span>
            اختر زبوناً من القائمة لعرض كشف حسابه وتسديد دينه
          </div>
        </div>
      </div>
    </section>

  </main>

  <!-- MODALS -->

  <!-- Add/Edit Product Modal -->
  <div id="product-modal" class="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 hidden">
    <div class="bg-white w-full max-w-md rounded-2xl p-6 shadow-xl space-y-4">
      <h3 id="product-modal-title" class="font-bold text-lg text-slate-800">إضافة منتج جديد</h3>
      <input type="hidden" id="pm-id">
      <div class="space-y-3">
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">اسم المنتج</label>
          <input type="text" id="pm-name" class="w-full px-3 py-2 border rounded-xl text-sm">
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-bold text-slate-600 block mb-1">التصنيف</label>
            <input type="text" id="pm-category" value="عام" class="w-full px-3 py-2 border rounded-xl text-sm">
          </div>
          <div>
            <label class="text-xs font-bold text-slate-600 block mb-1">الوحدة</label>
            <input type="text" id="pm-unit" value="قطعة" class="w-full px-3 py-2 border rounded-xl text-sm">
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-bold text-slate-600 block mb-1">سعر البيع (${currency})</label>
            <input type="number" id="pm-price" min="0" step="any" class="w-full px-3 py-2 border rounded-xl text-sm">
          </div>
          <div>
            <label class="text-xs font-bold text-slate-600 block mb-1">سعر الشراء (التكلفة)</label>
            <input type="number" id="pm-cost" min="0" step="any" class="w-full px-3 py-2 border rounded-xl text-sm">
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs font-bold text-slate-600 block mb-1">الكمية المتوفرة</label>
            <input type="number" id="pm-quantity" min="0" class="w-full px-3 py-2 border rounded-xl text-sm">
          </div>
          <div>
            <label class="text-xs font-bold text-slate-600 block mb-1">تنبيه عند وصول</label>
            <input type="number" id="pm-alert" min="1" value="5" class="w-full px-3 py-2 border rounded-xl text-sm">
          </div>
        </div>
      </div>
      <div class="flex gap-2 justify-end pt-3">
        <button onclick="closeProductModal()" class="px-4 py-2 border rounded-xl text-sm text-slate-600">إلغاء</button>
        <button onclick="saveProduct()" class="px-5 py-2 bg-emerald-600 text-white font-bold rounded-xl text-sm">حفظ المنتج</button>
      </div>
    </div>
  </div>

  <!-- Add Customer Modal -->
  <div id="customer-modal" class="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 hidden">
    <div class="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl space-y-4">
      <h3 class="font-bold text-lg text-slate-800">تسجيل زبون في دفتر الديون</h3>
      <div class="space-y-3">
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">اسم الزبون الكامل</label>
          <input type="text" id="cm-name" placeholder="مثال: أحمد مصطفى" class="w-full px-3 py-2 border rounded-xl text-sm">
        </div>
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">رقم الهاتف (اختياري للتذكير)</label>
          <input type="tel" id="cm-phone" placeholder="05XXXXXXXX" class="w-full px-3 py-2 border rounded-xl text-sm">
        </div>
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">مبلغ الدين الابتدائي إن وجد (${currency})</label>
          <input type="number" id="cm-initial-debt" min="0" value="0" class="w-full px-3 py-2 border rounded-xl text-sm">
        </div>
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">ملاحظات</label>
          <input type="text" id="cm-notes" placeholder="ملاحظة عن الزبون" class="w-full px-3 py-2 border rounded-xl text-sm">
        </div>
      </div>
      <div class="flex gap-2 justify-end pt-3">
        <button onclick="closeCustomerModal()" class="px-4 py-2 border rounded-xl text-sm text-slate-600">إلغاء</button>
        <button onclick="saveCustomer()" class="px-5 py-2 bg-slate-900 text-white font-bold rounded-xl text-sm">حفظ الزبون</button>
      </div>
    </div>
  </div>

  <!-- Debt Checkout Modal from POS -->
  <div id="debt-checkout-modal" class="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 hidden">
    <div class="bg-white w-full max-w-md rounded-2xl p-6 shadow-xl space-y-4">
      <h3 class="font-bold text-lg text-slate-800">تسجيل الفاتورة كدين على زبون</h3>
      <div class="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
        المبلغ الإجمالي للفاتورة: <strong id="dcm-amount" class="text-sm font-bold">0 ${currency}</strong>
      </div>
      <div class="space-y-3">
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">اختر الزبون أو اكتب اسماً جديداً</label>
          <select id="dcm-customer-select" class="w-full px-3 py-2 border rounded-xl text-sm mb-2" onchange="handleDebtSelectChange()">
            <option value="">-- اختر زبوناً مسجلاً مسبقاً --</option>
          </select>
          <input type="text" id="dcm-new-name" placeholder="أو اكتب اسم زبون جديد فوراً" class="w-full px-3 py-2 border rounded-xl text-sm">
        </div>
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">رقم الهاتف (إذا كان جديداً)</label>
          <input type="tel" id="dcm-phone" placeholder="05XXXXXXXX" class="w-full px-3 py-2 border rounded-xl text-sm">
        </div>
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">ملاحظة الفاتورة</label>
          <input type="text" id="dcm-note" placeholder="مشتريات بقالة بالآجل" class="w-full px-3 py-2 border rounded-xl text-sm">
        </div>
      </div>
      <div class="flex gap-2 justify-end pt-3">
        <button onclick="closeDebtCheckoutModal()" class="px-4 py-2 border rounded-xl text-sm text-slate-600">إلغاء</button>
        <button onclick="confirmDebtCheckout()" class="px-5 py-2 bg-slate-900 text-white font-bold rounded-xl text-sm">تأكيد وتسجيل الدين</button>
      </div>
    </div>
  </div>

  <!-- Repayment Modal -->
  <div id="repay-modal" class="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 hidden">
    <div class="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl space-y-4">
      <h3 class="font-bold text-lg text-slate-800">تسديد دفعة من الدين</h3>
      <input type="hidden" id="rm-customer-id">
      <div class="text-sm text-slate-600">
        الزبون: <strong id="rm-customer-name" class="text-slate-900"></strong><br>
        المبلغ الإجمالي المستحق: <strong id="rm-current-debt" class="text-rose-600 font-bold"></strong>
      </div>
      <div class="space-y-3">
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">المبلغ المسدد الآن (${currency})</label>
          <input type="number" id="rm-amount" min="1" step="any" class="w-full px-3 py-2 border rounded-xl text-sm font-bold text-emerald-700 text-lg">
        </div>
        <div>
          <label class="text-xs font-bold text-slate-600 block mb-1">ملاحظة السداد</label>
          <input type="text" id="rm-note" value="تسديد دفعة نقدية" class="w-full px-3 py-2 border rounded-xl text-sm">
        </div>
      </div>
      <div class="flex gap-2 justify-end pt-3">
        <button onclick="closeRepayModal()" class="px-4 py-2 border rounded-xl text-sm text-slate-600">إلغاء</button>
        <button onclick="confirmRepayment()" class="px-5 py-2 bg-emerald-600 text-white font-bold rounded-xl text-sm">تأكيد القبض</button>
      </div>
    </div>
  </div>

  <!-- Pure LocalStorage & Application Logic Script -->
  <script>
    const STORAGE_KEY_PRODUCTS = 'dokkan_products_standalone_v1';
    const STORAGE_KEY_DEBTS = 'dokkan_debts_standalone_v1';
    const STORAGE_KEY_SALES = 'dokkan_sales_standalone_v1';

    let products = JSON.parse(localStorage.getItem(STORAGE_KEY_PRODUCTS) || '[]');
    let debts = JSON.parse(localStorage.getItem(STORAGE_KEY_DEBTS) || '[]');
    let sales = JSON.parse(localStorage.getItem(STORAGE_KEY_SALES) || '[]');
    let cart = [];
    let selectedCustomerId = null;

    // Default seed if completely empty
    if (products.length === 0) {
      products = [
        { id: '1', name: 'حليب مبستر 1 لتر', category: 'ألبان', price: 130, costPrice: 110, quantity: 20, minQuantityAlert: 5, unit: 'علبة' },
        { id: '2', name: 'سكر أبيض 1 كغ', category: 'أساسي', price: 100, costPrice: 85, quantity: 40, minQuantityAlert: 10, unit: 'كيس' },
        { id: '3', name: 'زيت طهي 2 لتر', category: 'زيوت', price: 450, costPrice: 400, quantity: 12, minQuantityAlert: 4, unit: 'قارورة' },
        { id: '4', name: 'شاي أحمر 250غ', category: 'مشروبات', price: 220, costPrice: 180, quantity: 15, minQuantityAlert: 5, unit: 'علبة' },
        { id: '5', name: 'خبز طازج', category: 'مخبوزات', price: 15, costPrice: 10, quantity: 50, minQuantityAlert: 10, unit: 'قطعة' }
      ];
      localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(products));
    }

    if (debts.length === 0) {
      debts = [
        {
          id: 'c1',
          name: 'عمي أحمد (الجار)',
          phone: '0555123456',
          totalDebt: 850,
          notes: 'يسدد أول كل شهر',
          transactions: [
            { id: 't1', date: new Date().toISOString().split('T')[0], type: 'debt_added', amount: 850, remainingAfter: 850, note: 'مشتريات تموينية' }
          ]
        }
      ];
      localStorage.setItem(STORAGE_KEY_DEBTS, JSON.stringify(debts));
    }

    function saveAll() {
      localStorage.setItem(STORAGE_KEY_PRODUCTS, JSON.stringify(products));
      localStorage.setItem(STORAGE_KEY_DEBTS, JSON.stringify(debts));
      localStorage.setItem(STORAGE_KEY_SALES, JSON.stringify(sales));
    }

    // Tabs switching
    function switchTab(tabId) {
      document.querySelectorAll('.view-panel').forEach(el => el.classList.add('hidden'));
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('bg-emerald-600', 'text-white', 'shadow-sm');
        btn.classList.add('bg-slate-100', 'text-slate-700');
      });

      const activeView = document.getElementById('view-' + tabId);
      const activeBtn = document.getElementById('tab-btn-' + tabId);
      if (activeView) activeView.classList.remove('hidden');
      if (activeBtn) {
        activeBtn.classList.remove('bg-slate-100', 'text-slate-700');
        activeBtn.classList.add('bg-emerald-600', 'text-white', 'shadow-sm');
      }

      if (tabId === 'dashboard') updateDashboard();
      if (tabId === 'pos') renderPosProducts();
      if (tabId === 'products') renderInventory();
      if (tabId === 'debts') renderDebtsList();
    }

    // 1. Dashboard
    function updateDashboard() {
      const prodCount = products.length;
      const invVal = products.reduce((sum, p) => sum + (p.price * p.quantity), 0);
      const totalDebtsVal = debts.reduce((sum, d) => sum + d.totalDebt, 0);
      const activeDebtors = debts.filter(d => d.totalDebt > 0).length;
      
      const today = new Date().toISOString().split('T')[0];
      const todaySales = sales.filter(s => s.timestamp && s.timestamp.startsWith(today));
      const todaySalesVal = todaySales.reduce((sum, s) => sum + s.totalAmount, 0);

      const lowStock = products.filter(p => p.quantity <= (p.minQuantityAlert || 5));

      document.getElementById('stat-products-count').innerText = prodCount + ' صنف';
      document.getElementById('stat-inventory-val').innerText = 'القيمة: ' + invVal.toLocaleString() + ' ${currency}';
      document.getElementById('stat-total-debts').innerText = totalDebtsVal.toLocaleString() + ' ${currency}';
      document.getElementById('stat-debtors-count').innerText = activeDebtors + ' زبائن عليهم مستحقات';
      document.getElementById('stat-today-sales').innerText = todaySalesVal.toLocaleString() + ' ${currency}';
      document.getElementById('stat-sales-count').innerText = todaySales.length + ' عمليات بيع اليوم';
      document.getElementById('stat-low-stock-count').innerText = lowStock.length + ' أصناف';

      // Debtors preview
      const topDebtors = [...debts].filter(d => d.totalDebt > 0).sort((a,b) => b.totalDebt - a.totalDebt).slice(0, 4);
      const dList = document.getElementById('dashboard-debtors-list');
      if (topDebtors.length === 0) {
        dList.innerHTML = '<div class="text-xs text-slate-400 py-3 text-center">لا توجد ديون معلقة حالياً، ممتاز!</div>';
      } else {
        dList.innerHTML = topDebtors.map(d => \`
          <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
            <div>
              <div class="font-bold text-sm text-slate-800">\${d.name}</div>
              <div class="text-xs text-slate-400">\${d.phone || 'بدون هاتف'}</div>
            </div>
            <div class="text-left">
              <span class="text-rose-600 font-bold text-sm">\${d.totalDebt.toLocaleString()} ${currency}</span>
            </div>
          </div>
        \`).join('');
      }

      // Low stock preview
      const lsList = document.getElementById('dashboard-low-stock-list');
      if (lowStock.length === 0) {
        lsList.innerHTML = '<div class="text-xs text-emerald-600 py-3 text-center font-bold">جميع البضائع متوفرة بكميات كافية!</div>';
      } else {
        lsList.innerHTML = lowStock.slice(0, 4).map(p => \`
          <div class="flex items-center justify-between p-2.5 rounded-xl bg-amber-50 border border-amber-100">
            <div>
              <div class="font-bold text-sm text-slate-800">\${p.name}</div>
              <div class="text-xs text-amber-700">سعر البيع: \${p.price} ${currency}</div>
            </div>
            <span class="px-2.5 py-1 rounded-lg bg-amber-200 text-amber-900 font-black text-xs">باقي \${p.quantity} \${p.unit || ''}</span>
          </div>
        \`).join('');
      }
    }

    // 2. POS
    function renderPosProducts() {
      const q = (document.getElementById('pos-search')?.value || '').trim().toLowerCase();
      const grid = document.getElementById('pos-products-grid');
      const filtered = products.filter(p => p.name.toLowerCase().includes(q) || (p.category && p.category.toLowerCase().includes(q)));
      
      if (filtered.length === 0) {
        grid.innerHTML = '<div class="col-span-full py-8 text-center text-slate-400 text-sm">لم يتم العثور على منتج بهذا الاسم</div>';
        return;
      }

      grid.innerHTML = filtered.map(p => {
        const isOutOfStock = p.quantity <= 0;
        return \`
          <button onclick="\${isOutOfStock ? '' : \`addToCart('\${p.id}')\`}" class="p-3 bg-white border border-slate-200 rounded-xl text-right shadow-sm hover:border-emerald-500 transition-all flex flex-col justify-between \${isOutOfStock ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'active:scale-95'}">
            <div>
              <div class="font-bold text-xs text-slate-800 truncate">\${p.name}</div>
              <div class="text-[11px] text-slate-400 mt-0.5">\${p.category || 'عام'}</div>
            </div>
            <div class="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
              <span class="text-xs font-bold text-emerald-700">\${p.price} ${currency}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded \${p.quantity <= (p.minQuantityAlert || 5) ? 'bg-amber-100 text-amber-800 font-bold' : 'bg-slate-100 text-slate-600'}">
                \${p.quantity} \${p.unit || ''}
              </span>
            </div>
          </button>
        \`;
      }).join('');
    }

    function addToCart(productId) {
      const prod = products.find(p => p.id === productId);
      if (!prod || prod.quantity <= 0) return;

      const existing = cart.find(item => item.product.id === productId);
      if (existing) {
        if (existing.quantity + 1 > prod.quantity) {
          alert('الكمية المطلوبة تتجاوز المتوفر في المخزن (' + prod.quantity + ')');
          return;
        }
        existing.quantity += 1;
        existing.subtotal = existing.quantity * existing.unitPrice;
      } else {
        cart.push({
          product: prod,
          quantity: 1,
          unitPrice: prod.price,
          subtotal: prod.price
        });
      }
      renderCart();
    }

    function updateCartQty(productId, delta) {
      const item = cart.find(i => i.product.id === productId);
      if (!item) return;

      const newQty = item.quantity + delta;
      if (newQty <= 0) {
        cart = cart.filter(i => i.product.id !== productId);
      } else {
        const prod = products.find(p => p.id === productId);
        if (prod && newQty > prod.quantity) {
          alert('الكمية المطلوبة تتجاوز المتوفر في المخزن');
          return;
        }
        item.quantity = newQty;
        item.subtotal = newQty * item.unitPrice;
      }
      renderCart();
    }

    function clearCart() {
      cart = [];
      renderCart();
    }

    function renderCart() {
      const container = document.getElementById('pos-cart-items');
      const totalEl = document.getElementById('pos-cart-total');

      if (cart.length === 0) {
        container.innerHTML = '<div class="py-12 text-center text-slate-300 text-sm">السلة فارغة. اضغط على أي منتج لإضافته فوراً.</div>';
        totalEl.innerText = '0.00 ${currency}';
        return;
      }

      const total = cart.reduce((sum, i) => sum + i.subtotal, 0);
      totalEl.innerText = total.toLocaleString() + ' ${currency}';

      container.innerHTML = cart.map(item => \`
        <div class="p-2.5 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-between">
          <div class="flex-1 pr-1">
            <div class="font-bold text-xs text-slate-800">\${item.product.name}</div>
            <div class="text-[11px] text-slate-500">\${item.unitPrice} × \${item.quantity} = <strong>\${item.subtotal} ${currency}</strong></div>
          </div>
          <div class="flex items-center gap-1">
            <button onclick="updateCartQty('\${item.product.id}', -1)" class="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-100">-</button>
            <span class="w-6 text-center font-bold text-xs">\${item.quantity}</span>
            <button onclick="updateCartQty('\${item.product.id}', 1)" class="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-100">+</button>
          </div>
        </div>
      \`).join('');
    }

    function checkoutSale(paymentType, customerInfo = null) {
      if (cart.length === 0) {
        alert('السلة فارغة! الرجاء اختيار بضائع أولاً.');
        return;
      }

      const totalAmount = cart.reduce((sum, i) => sum + i.subtotal, 0);

      // Deduct inventory
      cart.forEach(item => {
        const p = products.find(prod => prod.id === item.product.id);
        if (p) {
          p.quantity = Math.max(0, p.quantity - item.quantity);
          p.updatedAt = new Date().toISOString();
        }
      });

      // Record sale
      const sale = {
        id: 'sale_' + Date.now(),
        timestamp: new Date().toISOString(),
        items: [...cart],
        totalAmount,
        paymentType,
        customerName: customerInfo?.name || (paymentType === 'cash' ? 'زبون نقدي' : '')
      };
      sales.unshift(sale);

      // If debt, add to customer record
      if (paymentType === 'debt' && customerInfo) {
        let cust = debts.find(d => d.id === customerInfo.id);
        if (!cust) {
          cust = {
            id: 'cust_' + Date.now(),
            name: customerInfo.name,
            phone: customerInfo.phone || '',
            totalDebt: 0,
            transactions: []
          };
          debts.unshift(cust);
        }
        cust.totalDebt += totalAmount;
        cust.transactions.unshift({
          id: 'tx_' + Date.now(),
          date: new Date().toISOString().split('T')[0],
          type: 'debt_added',
          amount: totalAmount,
          remainingAfter: cust.totalDebt,
          note: customerInfo.note || 'شراء بضاعة بالآجل'
        });
      }

      saveAll();
      clearCart();
      renderPosProducts();
      alert('تم إتمام العملية بنجاح وخصم البضاعة من المخزن!');
    }

    // Modal for debt sale
    function openDebtSaleModal() {
      if (cart.length === 0) {
        alert('السلة فارغة!');
        return;
      }
      const total = cart.reduce((sum, i) => sum + i.subtotal, 0);
      document.getElementById('dcm-amount').innerText = total + ' ${currency}';
      
      const select = document.getElementById('dcm-customer-select');
      select.innerHTML = '<option value="">-- اختر زبوناً مسجلاً مسبقاً --</option>' +
        debts.map(d => \`<option value="\${d.id}">\${d.name} (الدين الحالي: \${d.totalDebt} ${currency})</option>\`).join('');

      document.getElementById('debt-checkout-modal').classList.remove('hidden');
    }

    function closeDebtCheckoutModal() {
      document.getElementById('debt-checkout-modal').classList.add('hidden');
    }

    function confirmDebtCheckout() {
      const select = document.getElementById('dcm-customer-select');
      const newName = (document.getElementById('dcm-new-name').value || '').trim();
      const phone = (document.getElementById('dcm-phone').value || '').trim();
      const note = (document.getElementById('dcm-note').value || '').trim();

      let custId = select.value;
      let custName = '';

      if (custId) {
        const found = debts.find(d => d.id === custId);
        custName = found ? found.name : '';
      } else if (newName) {
        custName = newName;
      } else {
        alert('الرجاء اختيار زبون أو كتابة اسم جديد.');
        return;
      }

      closeDebtCheckoutModal();
      checkoutSale('debt', { id: custId, name: custName, phone, note });
    }

    // 3. Inventory
    function renderInventory() {
      const q = (document.getElementById('inventory-search')?.value || '').trim().toLowerCase();
      const tbody = document.getElementById('inventory-table-body');
      const filtered = products.filter(p => p.name.toLowerCase().includes(q) || (p.category && p.category.toLowerCase().includes(q)));

      tbody.innerHTML = filtered.map(p => {
        const isLow = p.quantity <= (p.minQuantityAlert || 5);
        return \`
          <tr class="hover:bg-slate-50 transition-colors">
            <td class="p-3.5 font-bold text-slate-800">\${p.name}</td>
            <td class="p-3.5 text-slate-500">\${p.category || 'عام'}</td>
            <td class="p-3.5 font-bold text-emerald-700">\${p.price} ${currency}</td>
            <td class="p-3.5">
              <div class="flex items-center gap-1.5">
                <button onclick="quickStockChange('\${p.id}', -1)" class="w-6 h-6 rounded bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200">-</button>
                <span class="font-bold px-1">\${p.quantity} \${p.unit || ''}</span>
                <button onclick="quickStockChange('\${p.id}', 1)" class="w-6 h-6 rounded bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200">+</button>
              </div>
            </td>
            <td class="p-3.5">
              <span class="px-2 py-0.5 rounded-full text-xs font-bold \${p.quantity === 0 ? 'bg-rose-100 text-rose-700' : isLow ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}">
                \${p.quantity === 0 ? 'نفد' : isLow ? 'منخفض' : 'متوفر'}
              </span>
            </td>
            <td class="p-3.5 text-center">
              <div class="flex items-center justify-center gap-2">
                <button onclick="editProduct('\${p.id}')" class="text-xs text-blue-600 font-bold hover:underline">تعديل</button>
                <button onclick="deleteProduct('\${p.id}')" class="text-xs text-rose-600 font-bold hover:underline">حذف</button>
              </div>
            </td>
          </tr>
        \`;
      }).join('');
    }

    function quickStockChange(productId, delta) {
      const p = products.find(i => i.id === productId);
      if (!p) return;
      p.quantity = Math.max(0, p.quantity + delta);
      saveAll();
      renderInventory();
    }

    function openAddProductModal() {
      document.getElementById('product-modal-title').innerText = 'إضافة منتج جديد';
      document.getElementById('pm-id').value = '';
      document.getElementById('pm-name').value = '';
      document.getElementById('pm-category').value = 'عام';
      document.getElementById('pm-unit').value = 'قطعة';
      document.getElementById('pm-price').value = '';
      document.getElementById('pm-cost').value = '';
      document.getElementById('pm-quantity').value = '10';
      document.getElementById('pm-alert').value = '5';
      document.getElementById('product-modal').classList.remove('hidden');
    }

    function editProduct(productId) {
      const p = products.find(i => i.id === productId);
      if (!p) return;
      document.getElementById('product-modal-title').innerText = 'تعديل منتج: ' + p.name;
      document.getElementById('pm-id').value = p.id;
      document.getElementById('pm-name').value = p.name;
      document.getElementById('pm-category').value = p.category || 'عام';
      document.getElementById('pm-unit').value = p.unit || 'قطعة';
      document.getElementById('pm-price').value = p.price;
      document.getElementById('pm-cost').value = p.costPrice || '';
      document.getElementById('pm-quantity').value = p.quantity;
      document.getElementById('pm-alert').value = p.minQuantityAlert || 5;
      document.getElementById('product-modal').classList.remove('hidden');
    }

    function closeProductModal() {
      document.getElementById('product-modal').classList.add('hidden');
    }

    function saveProduct() {
      const id = document.getElementById('pm-id').value;
      const name = document.getElementById('pm-name').value.trim();
      const category = document.getElementById('pm-category').value.trim() || 'عام';
      const unit = document.getElementById('pm-unit').value.trim() || 'قطعة';
      const price = parseFloat(document.getElementById('pm-price').value) || 0;
      const costPrice = parseFloat(document.getElementById('pm-cost').value) || 0;
      const quantity = parseInt(document.getElementById('pm-quantity').value) || 0;
      const minQuantityAlert = parseInt(document.getElementById('pm-alert').value) || 5;

      if (!name || price <= 0) {
        alert('الرجاء إدخال اسم المنتج وسعر البيع بشكل صحيح');
        return;
      }

      if (id) {
        const p = products.find(i => i.id === id);
        if (p) {
          p.name = name; p.category = category; p.unit = unit;
          p.price = price; p.costPrice = costPrice; p.quantity = quantity;
          p.minQuantityAlert = minQuantityAlert;
        }
      } else {
        products.unshift({
          id: 'prod_' + Date.now(),
          name, category, unit, price, costPrice, quantity, minQuantityAlert
        });
      }

      saveAll();
      closeProductModal();
      renderInventory();
    }

    function deleteProduct(productId) {
      if (!confirm('هل أنت متأكد من حذف هذا المنتج من المخزن؟')) return;
      products = products.filter(p => p.id !== productId);
      saveAll();
      renderInventory();
    }

    // 4. Debts
    function renderDebtsList() {
      const q = (document.getElementById('debt-search')?.value || '').trim().toLowerCase();
      const container = document.getElementById('debts-customers-list');
      const filtered = debts.filter(d => d.name.toLowerCase().includes(q) || (d.phone && d.phone.includes(q)));

      if (filtered.length === 0) {
        container.innerHTML = '<div class="text-xs text-slate-400 py-6 text-center">لا يوجد زبائن يطابقون هذا البحث</div>';
        return;
      }

      container.innerHTML = filtered.map(d => {
        const isSelected = selectedCustomerId === d.id;
        return \`
          <button onclick="selectCustomer('\${d.id}')" class="w-full p-3 rounded-xl border text-right transition-all flex items-center justify-between \${isSelected ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}">
            <div>
              <div class="font-bold text-sm">\${d.name}</div>
              <div class="text-xs opacity-75">\${d.phone || 'بدون هاتف'}</div>
            </div>
            <div class="text-left font-black text-sm \${isSelected ? 'text-rose-300' : 'text-rose-600'}">
              \${d.totalDebt.toLocaleString()} ${currency}
            </div>
          </button>
        \`;
      }).join('');
    }

    function selectCustomer(id) {
      selectedCustomerId = id;
      renderDebtsList();
      renderCustomerLedger();
    }

    function renderCustomerLedger() {
      const container = document.getElementById('customer-ledger-container');
      const cust = debts.find(d => d.id === selectedCustomerId);

      if (!cust) {
        container.innerHTML = '<div class="text-center py-12 text-slate-400">اختر زبوناً من القائمة</div>';
        return;
      }

      container.innerHTML = \`
        <div class="space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 class="text-lg font-black text-slate-900">\${cust.name}</h2>
              <p class="text-xs text-slate-500">\${cust.phone ? '📞 ' + cust.phone : 'لا يوجد رقم هاتف'} \${cust.notes ? '• ' + cust.notes : ''}</p>
            </div>
            <div class="text-left bg-rose-50 border border-rose-100 px-4 py-2 rounded-xl">
              <span class="text-xs text-rose-600 block">إجمالي الدين المتبقي:</span>
              <span class="text-xl font-black text-rose-700">\${cust.totalDebt.toLocaleString()} ${currency}</span>
            </div>
          </div>

          <!-- Quick Action buttons for customer -->
          <div class="flex flex-wrap gap-2">
            <button onclick="openRepayModal('\${cust.id}')" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5">
              💰 قبض وتسديد دفعة
            </button>
            <button onclick="payFullDebt('\${cust.id}')" class="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold border border-slate-200">
              ✅ تسديد الحساب بالكامل (0 ${currency})
            </button>
            <button onclick="sendWhatsappReminder('\${cust.id}')" class="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-xl text-xs font-bold flex items-center gap-1">
              💬 رسالة تذكير واتساب
            </button>
          </div>

          <!-- Transactions log -->
          <div>
            <h4 class="text-xs font-bold text-slate-500 mb-2">سجل المعاملات والدفعات:</h4>
            <div class="space-y-2 max-h-[350px] overflow-y-auto">
              \${cust.transactions && cust.transactions.length > 0 ? cust.transactions.map(t => \`
                <div class="p-3 rounded-xl border border-slate-100 \${t.type === 'payment_made' ? 'bg-emerald-50/50' : 'bg-slate-50'} flex items-center justify-between text-xs">
                  <div>
                    <div class="font-bold text-slate-800">\${t.type === 'payment_made' ? '🟢 تسديد دفعة' : '🔴 إضافة دين'} - \${t.note || ''}</div>
                    <div class="text-[11px] text-slate-400 mt-0.5">\${t.date}</div>
                  </div>
                  <div class="text-left font-bold \${t.type === 'payment_made' ? 'text-emerald-700' : 'text-rose-600'} text-sm">
                    \${t.type === 'payment_made' ? '-' : '+'}\${t.amount.toLocaleString()} ${currency}
                  </div>
                </div>
              \`).join('') : '<div class="text-xs text-slate-400 py-4 text-center">لا توجد حركات مسجلة بعد</div>'}
            </div>
          </div>
        </div>
      \`;
    }

    function openAddCustomerModal() {
      document.getElementById('cm-name').value = '';
      document.getElementById('cm-phone').value = '';
      document.getElementById('cm-initial-debt').value = '0';
      document.getElementById('cm-notes').value = '';
      document.getElementById('customer-modal').classList.remove('hidden');
    }

    function closeCustomerModal() {
      document.getElementById('customer-modal').classList.add('hidden');
    }

    function saveCustomer() {
      const name = document.getElementById('cm-name').value.trim();
      const phone = document.getElementById('cm-phone').value.trim();
      const initialDebt = parseFloat(document.getElementById('cm-initial-debt').value) || 0;
      const notes = document.getElementById('cm-notes').value.trim();

      if (!name) {
        alert('الرجاء كتابة اسم الزبون');
        return;
      }

      const newCust = {
        id: 'cust_' + Date.now(),
        name,
        phone,
        totalDebt: initialDebt,
        notes,
        transactions: initialDebt > 0 ? [
          {
            id: 'tx_' + Date.now(),
            date: new Date().toISOString().split('T')[0],
            type: 'debt_added',
            amount: initialDebt,
            remainingAfter: initialDebt,
            note: 'رصيد دين افتتاحي'
          }
        ] : []
      };

      debts.unshift(newCust);
      saveAll();
      closeCustomerModal();
      selectCustomer(newCust.id);
    }

    function openRepayModal(customerId) {
      const cust = debts.find(d => d.id === customerId);
      if (!cust) return;
      document.getElementById('rm-customer-id').value = cust.id;
      document.getElementById('rm-customer-name').innerText = cust.name;
      document.getElementById('rm-current-debt').innerText = cust.totalDebt.toLocaleString() + ' ${currency}';
      document.getElementById('rm-amount').value = cust.totalDebt;
      document.getElementById('repay-modal').classList.remove('hidden');
    }

    function closeRepayModal() {
      document.getElementById('repay-modal').classList.add('hidden');
    }

    function confirmRepayment() {
      const custId = document.getElementById('rm-customer-id').value;
      const amount = parseFloat(document.getElementById('rm-amount').value) || 0;
      const note = document.getElementById('rm-note').value.trim() || 'تسديد دفعة';

      const cust = debts.find(d => d.id === custId);
      if (!cust || amount <= 0) return;

      cust.totalDebt = Math.max(0, cust.totalDebt - amount);
      cust.transactions.unshift({
        id: 'tx_' + Date.now(),
        date: new Date().toISOString().split('T')[0],
        type: 'payment_made',
        amount: amount,
        remainingAfter: cust.totalDebt,
        note
      });

      saveAll();
      closeRepayModal();
      renderDebtsList();
      renderCustomerLedger();
    }

    function payFullDebt(customerId) {
      const cust = debts.find(d => d.id === customerId);
      if (!cust || cust.totalDebt <= 0) {
        alert('هذا الزبون لا يترتب عليه أي دين حالياً.');
        return;
      }
      if (!confirm('هل تريد تأكيد تسديد كامل دين الزبون (' + cust.name + ') بقيمة ' + cust.totalDebt + ' ${currency}؟')) return;

      const settledAmount = cust.totalDebt;
      cust.totalDebt = 0;
      cust.transactions.unshift({
        id: 'tx_' + Date.now(),
        date: new Date().toISOString().split('T')[0],
        type: 'payment_made',
        amount: settledAmount,
        remainingAfter: 0,
        note: 'تسديد كامل الحساب (خالص)'
      });

      saveAll();
      renderDebtsList();
      renderCustomerLedger();
      alert('تم تسديد الحساب بالكامل وتحديث الدفتر!');
    }

    function sendWhatsappReminder(customerId) {
      const cust = debts.find(d => d.id === customerId);
      if (!cust) return;
      const msg = encodeURIComponent(\`السلام عليكم أخي \${cust.name}، نود تذكيركم بمحبة بأن المبلغ المتبقي في حساب دكان (\${"${shopName}"}) هو \${cust.totalDebt} ${currency}. جزاكم الله خيراً وشكراً لتعاملكم معنا.\`);
      const phoneNum = cust.phone ? cust.phone.replace(/[^0-9]/g, '') : '';
      const url = phoneNum ? \`https://wa.me/\${phoneNum}?text=\${msg}\` : \`https://wa.me/?text=\${msg}\`;
      window.open(url, '_blank');
    }

    // Init on load
    updateDashboard();
  </script>
</body>
</html>`;
}
