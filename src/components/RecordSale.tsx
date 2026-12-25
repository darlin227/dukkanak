import React, { useState, useEffect, useMemo } from 'react';
import { invoiceDebtInfo } from '../lib/ops';
import { PlusCircle, Clock, CheckCircle, Search, Ban, Printer, Banknote, CreditCard, ShoppingBag, ArrowDownRight, User } from 'lucide-react';
import { Product, DebtCustomer, Sale } from '../types';

interface RecordSaleProps {
  products: Product[];
  debts: DebtCustomer[];
  sales: Sale[];
  currency: string;
  onRecordSale: (saleData: {
    productName: string;
    quantity: number;
    unitPrice: number;
    paymentType: 'cash' | 'debt';
    customerId?: string;
    customerName?: string;
    notes?: string;
    matchedProductId?: string;
  }) => void;
  onVoidSale: (saleId: string) => void;
  onViewReceipt: (sale: Sale) => void;
}

export const RecordSale: React.FC<RecordSaleProps> = ({
  products,
  debts,
  sales,
  currency,
  onRecordSale,
  onVoidSale,
  onViewReceipt,
}) => {
  // Live current time display to show the seller that the timestamp is tracked automatically
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Form inputs
  const [productInput, setProductInput] = useState('');
  const [quantity, setQuantity] = useState<number>(1);
  const [unitPrice, setUnitPrice] = useState<string>('');
  const [paymentType, setPaymentType] = useState<'cash' | 'debt'>('cash');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [newCustomerName, setNewCustomerName] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Search filter for sales list
  const [salesSearch, setSalesSearch] = useState('');

  // Find if typed product matches an inventory item
  const matchedProduct = useMemo(() => {
    if (!productInput.trim()) return null;
    return (
      products.find(
        (p) => p.name.trim().toLowerCase() === productInput.trim().toLowerCase()
      ) || null
    );
  }, [productInput, products]);

  // Handle selecting a product from suggestions or typing
  const handleSelectProduct = (p: Product) => {
    setProductInput(p.name);
    setUnitPrice(p.price.toString());
  };

  // Total price calculation
  const parsedPrice = parseFloat(unitPrice) || 0;
  const totalAmount = quantity * parsedPrice;

  // Form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!productInput.trim()) {
      alert('الرجاء إدخال اسم المنتج');
      return;
    }

    if (!quantity || quantity <= 0) {
      alert('الرجاء إدخال كمية صحيحة (1 على الأقل)');
      return;
    }

    if (parsedPrice < 0) {
      alert('الرجاء إدخال سعر صحيح');
      return;
    }

    let custName = '';
    let custId: string | undefined = undefined;

    if (paymentType === 'debt') {
      if (selectedCustomerId) {
        const found = debts.find((d) => d.id === selectedCustomerId);
        if (found) {
          custId = found.id;
          custName = found.name;
        }
      } else if (newCustomerName.trim()) {
        custName = newCustomerName.trim();
      } else {
        alert('الرجاء اختيار زبون مسجل أو كتابة اسم الزبون لتسجيل الدين عليه');
        return;
      }
    }

    onRecordSale({
      productName: productInput.trim(),
      quantity,
      unitPrice: parsedPrice,
      paymentType,
      customerId: custId,
      customerName: custName || undefined,
      notes: notes.trim() || undefined,
      matchedProductId: matchedProduct?.id,
    });

    // Toast
    setSuccessToast(`تم تسجيل بيع (${quantity} ${productInput}) بنجاح!`);
    setTimeout(() => setSuccessToast(null), 3000);

    // Reset fields for next fast entry
    setProductInput('');
    setQuantity(1);
    setUnitPrice('');
    setNotes('');
    setPaymentType('cash');
    setSelectedCustomerId('');
    setNewCustomerName('');
  };

  // Calculations for Today's summary
  const todayStr = new Date().toISOString().split('T')[0];
  const todaySales = sales.filter((s) => s.status !== 'void' && s.timestamp.startsWith(todayStr));
  const todayTotalAmount = todaySales.reduce((acc, s) => acc + s.totalAmount, 0);
  const todayCashAmount = todaySales
    .filter((s) => s.paymentType === 'cash')
    .reduce((acc, s) => acc + s.totalAmount, 0);
  const todayDebtAmount = todaySales
    .filter((s) => s.paymentType === 'debt')
    .reduce((acc, s) => acc + s.totalAmount, 0);

  // Filtered sales list
  const filteredSales = sales.filter((s) => {
    const q = salesSearch.toLowerCase();
    const matchInv = s.invoiceNumber.toLowerCase().includes(q);
    const matchCust = s.customerName && s.customerName.toLowerCase().includes(q);
    const matchItems = s.items.some((i) => i.productName.toLowerCase().includes(q));
    return matchInv || matchCust || matchItems;
  });

  return (
    <div id="record-sale-view" className="space-y-6 animate-in fade-in duration-200">
      
      {/* Auto Timestamp & Fast Header Banner */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              تسجيل عملية بيع جديدة
            </h2>
            <p className="text-xs text-slate-500">
              اكتب اسم المنتج والكمية وسيقوم النظام بحفظ التاريخ والتوقيت والخصم تلقائياً
            </p>
          </div>
        </div>

        {/* Live Auto-Timestamp Pill */}
        <div className="flex items-center gap-2 bg-emerald-50/90 border border-emerald-200/80 px-4 py-2.5 rounded-2xl text-emerald-900 shrink-0">
          <Clock className="w-4 h-4 text-emerald-600 animate-pulse" />
          <div className="text-right">
            <span className="text-[10px] font-bold text-emerald-700 block">التاريخ والوقت المسجل تلقائياً:</span>
            <span className="text-xs sm:text-sm font-black font-mono">
              {currentTime.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })} • {currentTime.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </div>
        </div>
      </div>

      {/* Success Notification Toast */}
      {successToast && (
        <div className="p-3.5 bg-emerald-600 text-white rounded-2xl shadow-md flex items-center gap-2 text-sm font-bold animate-in slide-in-from-top duration-200">
          <CheckCircle className="w-5 h-5 text-emerald-200" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Main Form: Register Product & Quantity */}
      <div className="bg-white p-5 sm:p-7 rounded-3xl border border-slate-200 shadow-sm space-y-5">
        <form onSubmit={handleSubmit} className="space-y-5">
          
          {/* Product and Quantity Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            
            {/* Product Name (with quick autocomplete list) - 6 cols */}
            <div className="md:col-span-6 space-y-1.5">
              <label className="text-xs sm:text-sm font-bold text-slate-800 flex items-center justify-between">
                <span>اسم المنتج المباع *</span>
                {matchedProduct && (
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                    متوفر بالمخزن: {matchedProduct.quantity} {matchedProduct.unit}
                  </span>
                )}
              </label>
              
              <div className="relative">
                <input
                  id="record-product-input"
                  type="text"
                  required
                  list="inventory-suggestions"
                  value={productInput}
                  onChange={(e) => {
                    setProductInput(e.target.value);
                    const match = products.find(
                      (p) => p.name.trim().toLowerCase() === e.target.value.trim().toLowerCase()
                    );
                    if (match) {
                      setUnitPrice(match.price.toString());
                    }
                  }}
                  placeholder="اكتب اسم المنتج أو اختره (مثال: حليب، خبز، سكر...)"
                  className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-slate-50 focus:bg-white transition-all"
                />

                <datalist id="inventory-suggestions">
                  {products.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.price} {currency} - متوفر: {p.quantity} {p.unit}
                    </option>
                  ))}
                </datalist>
              </div>

              {/* Quick pills of top products for one-click fill */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[10px] text-slate-400 font-bold self-center">بضائع شائعة:</span>
                {products.slice(0, 5).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProduct(p)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors"
                  >
                    {p.name} ({p.price} {currency})
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity - 3 cols */}
            <div className="md:col-span-3 space-y-1.5">
              <label className="text-xs sm:text-sm font-bold text-slate-800 block">
                الكمية المباعة *
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 font-black text-slate-700 flex items-center justify-center text-lg active:scale-95 transition-all"
                >
                  -
                </button>
                <input
                  id="record-quantity-input"
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseFloat(e.target.value) || 1))}
                  className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 text-center font-black text-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 font-black text-slate-700 flex items-center justify-center text-lg active:scale-95 transition-all"
                >
                  +
                </button>
              </div>

              {/* Quick quantity shortcuts */}
              <div className="flex gap-1 justify-center pt-0.5">
                {[1, 2, 3, 5, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setQuantity(num)}
                    className={`text-[10px] px-2 py-0.5 rounded-md font-bold transition-colors ${
                      quantity === num
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            {/* Unit Price & Total - 3 cols */}
            <div className="md:col-span-3 space-y-1.5">
              <label className="text-xs sm:text-sm font-bold text-slate-800 block">
                سعر الحبة / الوحدة ({currency}) *
              </label>
              <input
                id="record-price-input"
                type="number"
                min="0"
                step="any"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                placeholder="0.00"
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-base font-black text-emerald-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <div className="text-left text-xs font-bold text-slate-500">
                المجموع: <strong className="text-sm font-black text-slate-900">{totalAmount.toLocaleString()} {currency}</strong>
              </div>
            </div>

          </div>

          {/* Payment Type & Customer Option */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-bold text-slate-800">طريقة الدفع:</span>
              
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="pay-cash-btn"
                  onClick={() => setPaymentType('cash')}
                  className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
                    paymentType === 'cash'
                      ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/30'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  <span>دفع كاش (نقدي)</span>
                </button>

                <button
                  type="button"
                  id="pay-debt-btn"
                  onClick={() => setPaymentType('debt')}
                  className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
                    paymentType === 'debt'
                      ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-600/30'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  <span>تسجيل كدين (على الحساب)</span>
                </button>
              </div>
            </div>

            {/* If debt is selected: choose customer or enter new customer name */}
            {paymentType === 'debt' && (
              <div className="pt-2 border-t border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in fade-in duration-150">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    اختر الزبون من دفتر الديون:
                  </label>
                  <select
                    id="record-customer-select"
                    value={selectedCustomerId}
                    onChange={(e) => {
                      setSelectedCustomerId(e.target.value);
                      if (e.target.value) setNewCustomerName('');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="">-- اختر من الزبائن المسجلين ({debts.length}) --</option>
                    {debts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (عليه حالياً: {c.totalDebt.toLocaleString()} {currency})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    أو اكتب اسم زبون جديد فوراً:
                  </label>
                  <input
                    id="record-new-customer-input"
                    type="text"
                    value={newCustomerName}
                    disabled={!!selectedCustomerId}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    placeholder="مثال: الأخ مراد"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Action Row: Note & Submit Button */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
            <div className="w-full sm:flex-1">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظة اختيارية عن العملية..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              id="submit-record-sale-btn"
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-slate-900 hover:bg-black text-white text-sm font-black shadow-md shadow-slate-950/20 flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <PlusCircle className="w-5 h-5 text-emerald-400" />
              <span>تسجيل وحفظ البيع فوراً</span>
            </button>
          </div>

        </form>
      </div>

      {/* Summary of Today's Sales */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold text-slate-500 block">إجمالي مبيعات اليوم</span>
          <span className="text-xl font-black text-slate-900">
            {todayTotalAmount.toLocaleString()} <span className="text-xs text-slate-500 font-bold">{currency}</span>
          </span>
          <span className="text-[11px] text-slate-400 block mt-1">{todaySales.length} عمليات مسجلة اليوم</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold text-emerald-700 block">مبيعات نقدية (كاش في الدرج)</span>
          <span className="text-xl font-black text-emerald-700">
            {todayCashAmount.toLocaleString()} <span className="text-xs font-bold text-emerald-600">{currency}</span>
          </span>
          <span className="text-[11px] text-emerald-600 block mt-1">مدفوعة نقداً فوراً</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold text-rose-700 block">مبيعات مؤجلة (ديون على الزبائن)</span>
          <span className="text-xl font-black text-rose-600">
            {todayDebtAmount.toLocaleString()} <span className="text-xs font-bold text-rose-500">{currency}</span>
          </span>
          <span className="text-[11px] text-rose-500 block mt-1">مضافة إلى دفتر الديون</span>
        </div>
      </div>

      {/* Sales Log Table (سجل المبيعات المسجلة بالتاريخ التلقائي) */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-3 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <div>
            <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              <span>سجل المبيعات المسجلة (مرتبة حسب الأحدث)</span>
            </h3>
            <p className="text-xs text-slate-500">
              يتم تسجيل التاريخ والوقت أوتوماتيكياً مع كل عملية بيع
            </p>
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={salesSearch}
              onChange={(e) => setSalesSearch(e.target.value)}
              placeholder="بحث بالمنتج أو الزبون..."
              className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {filteredSales.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs space-y-1">
            <p className="font-bold text-sm text-slate-600">لا توجد مبيعات مسجلة حتى الآن</p>
            <p>استخدم النموذج أعلاه لتسجيل أول عملية بيع</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-3 sm:px-4">التاريخ والوقت المسجل</th>
                  <th className="p-3 sm:px-4">المنتج والكمية</th>
                  <th className="p-3 sm:px-4">نوع الدفع والزبون</th>
                  <th className="p-3 sm:px-4">المبلغ الإجمالي</th>
                  <th className="p-3 sm:px-4 text-center">الفاتورة / إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className={`hover:bg-slate-50/80 transition-colors ${sale.status === 'void' ? 'opacity-60 bg-slate-50' : ''}`}>
                    
                    {/* Timestamp */}
                    <td className="p-3 sm:px-4 font-mono text-slate-600 text-xs">
                      <div className="font-bold text-slate-800">
                        {new Date(sale.timestamp).toLocaleDateString('ar-EG', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(sale.timestamp).toLocaleTimeString('ar-EG', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </td>

                    {/* Products and Quantities */}
                    <td className="p-3 sm:px-4">
                      {sale.items.map((it, idx) => (
                        <div key={idx} className={`font-bold text-slate-900 text-xs sm:text-sm ${sale.status === 'void' ? 'line-through' : ''}`}>
                          {it.productName}{' '}
                          <span className="text-emerald-700 font-black">
                            ({it.quantity} × {it.unitPrice} {currency})
                          </span>
                        </div>
                      ))}
                      {sale.status === 'void' && (
                        <div className="inline-block mt-1 px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-black">
                          ملغاة — تم إرجاع الكمية للمخزون
                        </div>
                      )}
                      {sale.notes && (
                        <div className="text-[11px] text-slate-400 mt-0.5">ملاحظة: {sale.notes}</div>
                      )}
                    </td>

                    {/* Payment type & Customer */}
                    <td className="p-3 sm:px-4">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                          sale.paymentType === 'cash'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {sale.paymentType === 'cash' ? <Banknote className="w-3 h-3" /> : <CreditCard className="w-3 h-3" />}
                        {sale.paymentType === 'cash' ? 'نقدي (كاش)' : `دين: ${sale.customerName || 'زبون'}`}
                      </span>
                    </td>

                    {/* Total Amount */}
                    <td className="p-3 sm:px-4 font-black text-slate-900 text-sm sm:text-base">
                      {sale.totalAmount.toLocaleString()} {currency}
                    </td>

                    {/* Actions: View Receipt / Delete */}
                    <td className="p-3 sm:px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => onViewReceipt(sale)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                          title="عرض الفاتورة"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>وصل</span>
                        </button>
                        {sale.status !== 'void' && (
                          <button
                            onClick={() => {
                              const info = sale.paymentType === 'debt' ? invoiceDebtInfo(debts, sale.id) : null;
                              const debtText = info
                                ? `\nسيتم تخفيض دين الزبون بالمبلغ غير المسدّد من هذه الفاتورة فقط: ${info.unpaid.toLocaleString()} ${currency}.` +
                                  (info.paid > 0
                                    ? `\nالمبلغ المسدّد سابقاً منها (${info.paid.toLocaleString()} ${currency}) يبقى مسجلاً كدفعة مستلمة ولا يتغير، وعليك إرجاعه للزبون إن لزم.`
                                    : '')
                                : '';
                              if (
                                confirm(
                                  'هل تريد إلغاء هذه الفاتورة؟\nسيتم إرجاع الكمية إلى المخزون.' +
                                    debtText +
                                    '\nتبقى الفاتورة في السجل كملغاة.'
                                )
                              ) {
                                onVoidSale(sale.id);
                              }
                            }}
                            className="px-2 py-1 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1"
                            title="إلغاء الفاتورة"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>إلغاء</span>
                          </button>
                        )}
                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};
