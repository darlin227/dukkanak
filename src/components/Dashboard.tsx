import React from 'react';
import { Package, TrendingUp, AlertTriangle, BookOpen, ShoppingBag, Plus, ArrowRight, CheckCircle2, ChevronLeft } from 'lucide-react';
import { Product, DebtCustomer, Sale, ActiveTab } from '../types';

interface DashboardProps {
  products: Product[];
  debts: DebtCustomer[];
  sales: Sale[];
  currency: string;
  setActiveTab: (tab: ActiveTab) => void;
  onSelectCustomer: (customerId: string) => void;
  onQuickAddStock: (productId: string, amount: number) => void;
  onOpenAddProduct: () => void;
  onOpenAddCustomer: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  products,
  debts,
  sales,
  currency,
  setActiveTab,
  onSelectCustomer,
  onQuickAddStock,
  onOpenAddProduct,
  onOpenAddCustomer,
}) => {
  // Calculations
  const totalProductsCount = products.length;
  const totalStockQuantity = products.reduce((acc, p) => acc + p.quantity, 0);
  const totalInventoryRetailValue = products.reduce((acc, p) => acc + (p.price * p.quantity), 0);
  const totalInventoryCostValue = products.reduce((acc, p) => acc + ((p.costPrice || 0) * p.quantity), 0);

  // Debts
  const activeDebtors = debts.filter(d => d.totalDebt > 0);
  const totalDebtsAmount = debts.reduce((acc, d) => acc + d.totalDebt, 0);

  // Sales Today
  const todayStr = new Date().toISOString().split('T')[0];
  const todaySales = sales.filter(s => s.timestamp.startsWith(todayStr));
  const todaySalesTotal = todaySales.reduce((acc, s) => acc + s.totalAmount, 0);
  const todaySalesProfit = todaySales.reduce((acc, s) => acc + (s.profit || 0), 0);

  // Low stock
  const lowStockProducts = products.filter(p => p.quantity <= (p.minQuantityAlert || 5));

  // Top Debtors
  const topDebtors = [...activeDebtors]
    .sort((a, b) => b.totalDebt - a.totalDebt)
    .slice(0, 5);

  return (
    <div id="dashboard-view" className="space-y-6 animate-in fade-in duration-200">
      
      {/* Welcome Banner & Quick summary */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white p-6 rounded-3xl shadow-sm border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 mb-2">
            مرحباً بك في لوحة تحكم دكانك 🏬
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-white">
            ملخص الأداء والمخزون وحسابات الزبائن
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
            جميع العمليات مسجلة محلياً في هاتفك أو جهازك وتعمل بدون حاجة لشبكة إنترنت.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            id="quick-pos-btn"
            onClick={() => setActiveTab('pos')}
            className="px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-sm transition-all flex items-center gap-2 active:scale-95"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>فاتورة بيع سريعة</span>
          </button>
          <button
            id="quick-debt-btn"
            onClick={onOpenAddCustomer}
            className="px-4 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs sm:text-sm border border-slate-700 transition-all flex items-center gap-2"
          >
            <BookOpen className="w-4 h-4 text-rose-300" />
            <span>تسجيل دين لزبون</span>
          </button>
        </div>
      </div>

      {/* Main Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Card 1: Inventory Value */}
        <div id="stat-card-inventory" className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm hover:border-emerald-200 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">إجمالي البضائع بالمخزن</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">
              {totalInventoryRetailValue.toLocaleString()} <span className="text-sm font-bold text-slate-500">{currency}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              <span>عدد الأصناف: <strong>{totalProductsCount}</strong></span>
              <span>القطع: <strong>{totalStockQuantity}</strong></span>
            </div>
          </div>
        </div>

        {/* Card 2: Total Outstanding Debts */}
        <div id="stat-card-debts" className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm hover:border-rose-200 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">إجمالي ديون الزبائن</span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-rose-600">
              {totalDebtsAmount.toLocaleString()} <span className="text-sm font-bold text-slate-500">{currency}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              <span>الزبائن المدينون: <strong className="text-rose-600">{activeDebtors.length}</strong></span>
              <button
                onClick={() => setActiveTab('debts')}
                className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-0.5"
              >
                دفتر الديون
              </button>
            </div>
          </div>
        </div>

        {/* Card 3: Today's Sales */}
        <div id="stat-card-sales" className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm hover:border-emerald-200 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">مبيعات اليوم</span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">
              {todaySalesTotal.toLocaleString()} <span className="text-sm font-bold text-slate-500">{currency}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              <span>الفواتير: <strong>{todaySales.length}</strong></span>
              <span className="text-emerald-700 font-bold">ربح تقريبي: {todaySalesProfit.toLocaleString()} {currency}</span>
            </div>
          </div>
        </div>

        {/* Card 4: Low Stock Alerts */}
        <div id="stat-card-low-stock" className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm hover:border-amber-200 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">نقص المخزون والتنبيهات</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-amber-600">
              {lowStockProducts.length} <span className="text-sm font-bold text-slate-500">صنف بحاجة لتزويد</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 mt-2 pt-2 border-t border-slate-100">
              <span>أصناف نفدت تماماً: <strong className="text-rose-600">{products.filter(p => p.quantity <= 0).length}</strong></span>
              <button
                onClick={() => setActiveTab('inventory')}
                className="text-amber-700 font-bold hover:underline"
              >
                عرض النواقص
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Two Column Layout: Top Debtors & Low Stock Action Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Column 1: Top Debtors */}
        <div id="dashboard-top-debtors" className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-rose-600" />
                <span>أعلى الديون المتبقية للمشترين</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">يمكنك التسديد أو مراجعة الحساب بضغطة زر</p>
            </div>
            <button
              onClick={() => setActiveTab('debts')}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              <span>فتح الدفتر بالكامل</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {topDebtors.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-xs">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
              لا توجد ديون مستحقة حالياً. جميع الحسابات مسددة!
            </div>
          ) : (
            <div className="space-y-2.5">
              {topDebtors.map((customer) => (
                <div
                  key={customer.id}
                  className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between transition-colors"
                >
                  <div className="pr-1">
                    <div className="font-bold text-sm text-slate-900">{customer.name}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {customer.phone ? `📞 ${customer.phone}` : 'بدون هاتف'} 
                      {customer.notes ? ` • ${customer.notes}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-left">
                    <div className="font-black text-rose-600 text-sm sm:text-base">
                      {customer.totalDebt.toLocaleString()} <span className="text-xs font-medium text-slate-500">{currency}</span>
                    </div>
                    <button
                      onClick={() => {
                        setActiveTab('debts');
                        onSelectCustomer(customer.id);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-800 hover:bg-slate-900 hover:text-white text-xs font-bold shadow-xs transition-colors"
                    >
                      كشف الحساب
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Column 2: Low Stock Alert List */}
        <div id="dashboard-low-stock" className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>أصناف أوشكت على النفاد في المخزن</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">تزويد سريع بنقرة واحدة</p>
            </div>
            <button
              onClick={() => setActiveTab('inventory')}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              <span>إدارة المخزن</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {lowStockProducts.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-xs">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
              المخزن بحالة ممتازة، لا توجد بضائع ناقصة!
            </div>
          ) : (
            <div className="space-y-2.5">
              {lowStockProducts.slice(0, 5).map((product) => (
                <div
                  key={product.id}
                  className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/60 flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900">{product.name}</div>
                    <div className="text-xs text-amber-800 mt-0.5">
                      سعر البيع: {product.price} {currency} • التصنيف: {product.category}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 rounded-md text-xs font-black bg-amber-200 text-amber-900">
                      باقي: {product.quantity} {product.unit}
                    </span>
                    <button
                      onClick={() => onQuickAddStock(product.id, 10)}
                      className="px-2.5 py-1 rounded-md bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-bold shadow-xs transition-colors"
                      title="إضافة 10 قطع فوراً للرصيد"
                    >
                      +10
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
};
