import React, { useState, useMemo } from 'react';
import { Search, ShoppingCart, Trash2, Plus, Minus, CreditCard, Banknote, UserPlus, Check, AlertCircle, Sparkles } from 'lucide-react';
import { Product, CartItem, DebtCustomer, Sale } from '../types';

interface POSProps {
  products: Product[];
  debts: DebtCustomer[];
  currency: string;
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  onCompleteSale: (paymentType: 'cash' | 'debt', customerId?: string, customerName?: string, notes?: string) => void;
}

export const POS: React.FC<POSProps> = ({
  products,
  debts,
  currency,
  cart,
  setCart,
  onCompleteSale,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('الكل');
  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [saleNote, setSaleNote] = useState('');

  // Extract all categories
  const categories = useMemo(() => {
    const set = new Set<string>();
    set.add('الكل');
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  // Filtered products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.barcode && p.barcode.includes(searchTerm));
      const matchCategory =
        selectedCategory === 'الكل' || p.category === selectedCategory;
      return matchSearch && matchCategory;
    });
  }, [products, searchTerm, selectedCategory]);

  // Cart operations
  const addToCart = (product: Product) => {
    if (product.quantity <= 0) return;

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.quantity) {
          return prev; // can't exceed available stock
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                subtotal: (item.quantity + 1) * item.unitPrice,
              }
            : item
        );
      }
      return [
        ...prev,
        {
          product,
          quantity: 1,
          unitPrice: product.price,
          subtotal: product.price,
        },
      ];
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart((prev) => {
      const item = prev.find((i) => i.product.id === productId);
      if (!item) return prev;

      const newQty = item.quantity + delta;
      if (newQty <= 0) {
        return prev.filter((i) => i.product.id !== productId);
      }

      const prod = products.find((p) => p.id === productId);
      if (prod && newQty > prod.quantity) {
        return prev; // exceeded stock
      }

      return prev.map((i) =>
        i.product.id === productId
          ? { ...i, quantity: newQty, subtotal: newQty * i.unitPrice }
          : i
      );
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
  };

  // Cart Total
  const totalAmount = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.subtotal, 0);
  }, [cart]);

  // Handle Cash Checkout
  const handleCashCheckout = () => {
    if (cart.length === 0) return;
    onCompleteSale('cash');
  };

  // Handle Debt Checkout Confirm
  const handleConfirmDebtCheckout = () => {
    if (cart.length === 0) return;

    let custId: string | undefined = undefined;
    let custName = '';

    if (selectedCustomerId) {
      custId = selectedCustomerId;
      const found = debts.find((d) => d.id === selectedCustomerId);
      custName = found ? found.name : '';
    } else if (newCustomerName.trim()) {
      custName = newCustomerName.trim();
    } else {
      alert('الرجاء اختيار زبون مسجل أو كتابة اسم زبون جديد');
      return;
    }

    onCompleteSale('debt', custId, custName, saleNote);
    setIsDebtModalOpen(false);
    setSelectedCustomerId('');
    setNewCustomerName('');
    setNewCustomerPhone('');
    setSaleNote('');
  };

  return (
    <div id="pos-view" className="space-y-4 animate-in fade-in duration-200">
      
      {/* Top Banner with search & category filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 absolute right-3.5 top-3 text-slate-400" />
            <input
              id="pos-search-input"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="🔍 ابحث بالاسم أو الباركود (مثال: حليب، سكر، خبز)..."
              className="w-full pr-11 pl-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute left-3 top-3 text-xs text-slate-400 hover:text-slate-600"
              >
                مسح
              </button>
            )}
          </div>
        </div>

        {/* Categories horizontal scroll pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* POS Two-Columns: Left Products Grid (7 cols), Right Cart (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        {/* Products Grid */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1 font-semibold">
            <span>البضائع المتوفرة ({filteredProducts.length})</span>
            <span>اضغط على أي بطاقة لإضافتها فوراً للسلة</span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400 space-y-2">
              <p className="text-sm font-bold">لا يوجد منتج يطابق هذا البحث أو التصنيف</p>
              <button
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategory('الكل');
                }}
                className="text-xs text-emerald-600 font-bold hover:underline"
              >
                إعادة ضبط البحث
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[620px] overflow-y-auto p-1">
              {filteredProducts.map((product) => {
                const inCart = cart.find((i) => i.product.id === product.id);
                const isOutOfStock = product.quantity <= 0;
                const isLow = product.quantity <= (product.minQuantityAlert || 5);

                return (
                  <button
                    key={product.id}
                    id={`pos-item-${product.id}`}
                    disabled={isOutOfStock}
                    onClick={() => addToCart(product)}
                    className={`relative p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between group ${
                      isOutOfStock
                        ? 'bg-slate-100/70 border-slate-200 opacity-60 cursor-not-allowed'
                        : inCart
                        ? 'bg-emerald-50/60 border-emerald-500 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-emerald-400 hover:shadow-sm active:scale-95'
                    }`}
                  >
                    {/* Cart badge if added */}
                    {inCart && (
                      <span className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-emerald-600 text-white font-black text-xs flex items-center justify-center shadow-md">
                        {inCart.quantity}
                      </span>
                    )}

                    <div>
                      <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        {product.category || 'عام'}
                      </div>
                      <h4 className="font-bold text-xs sm:text-sm text-slate-800 leading-snug line-clamp-2">
                        {product.name}
                      </h4>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-end justify-between w-full">
                      <div>
                        <span className="text-xs font-bold text-slate-400 block text-[10px]">السعر</span>
                        <span className="text-sm sm:text-base font-black text-emerald-700">
                          {product.price} <span className="text-[10px] font-normal text-slate-500">{currency}</span>
                        </span>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          isOutOfStock
                            ? 'bg-rose-100 text-rose-700'
                            : isLow
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isOutOfStock ? 'نفد' : `${product.quantity} ${product.unit || 'قطع'}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Cart & Billing Column */}
        <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col min-h-[580px] sticky top-28">
          
          {/* Cart Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <ShoppingCart className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-base">سلة الفاتورة الحالية</h3>
                <span className="text-[11px] text-slate-400">{cart.length} أصناف مضافة</span>
              </div>
            </div>

            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح الكل</span>
              </button>
            )}
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto py-3 space-y-2.5 max-h-[340px] pr-0.5">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center py-16 text-center text-slate-300">
                <ShoppingCart className="w-12 h-12 stroke-[1.2] mb-3 opacity-60" />
                <p className="text-sm font-bold text-slate-500">السلة فارغة حالياً</p>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  اختر المواد التي يريدها المشتري من القائمة ليتم حساب المجموع تلقائياً
                </p>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.product.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                >
                  <div className="flex-1 min-w-0 pr-1">
                    <h5 className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                      {item.product.name}
                    </h5>
                    <div className="text-xs text-slate-500 mt-0.5">
                      <span>{item.unitPrice} {currency}</span>
                      <span className="mx-1.5 text-slate-300">×</span>
                      <span className="font-bold text-slate-800">{item.quantity}</span>
                      <span className="mx-1.5 text-slate-300">=</span>
                      <strong className="text-emerald-700 font-bold">{item.subtotal.toLocaleString()} {currency}</strong>
                    </div>
                  </div>

                  {/* Quantity Stepper */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => updateQuantity(item.product.id, -1)}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold text-sm active:scale-95"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center font-black text-xs text-slate-900">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.product.id, 1)}
                      disabled={item.quantity >= item.product.quantity}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold text-sm disabled:opacity-40 active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => removeFromCart(item.product.id)}
                      className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center mr-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Cart Bottom Summary & Checkout Buttons */}
          <div className="pt-4 border-t border-slate-100 space-y-3 mt-auto">
            <div className="flex items-center justify-between text-slate-600 text-sm">
              <span className="font-bold">المجموع الكلي المطلوب:</span>
              <div className="text-left">
                <span className="text-2xl sm:text-3xl font-black text-slate-950">
                  {totalAmount.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-emerald-700 mr-1.5">{currency}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                id="pos-cash-checkout-btn"
                disabled={cart.length === 0}
                onClick={handleCashCheckout}
                className="py-3.5 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:pointer-events-none text-white font-black text-xs sm:text-sm shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <Banknote className="w-4 h-4" />
                <span>دفع كاش (نقدي)</span>
              </button>

              <button
                id="pos-debt-checkout-btn"
                disabled={cart.length === 0}
                onClick={() => setIsDebtModalOpen(true)}
                className="py-3.5 px-3 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none text-white font-black text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <CreditCard className="w-4 h-4 text-amber-300" />
                <span>تسجيل على الحساب (دين)</span>
              </button>
            </div>

            <p className="text-[11px] text-center text-slate-400">
              سيتم خصم الكميات فوراً من المخزون وتحديث السجلات محلياً.
            </p>
          </div>
        </div>

      </div>

      {/* Debt Modal Dialog */}
      {isDebtModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-100 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-rose-600" />
                <span>تسجيل الفاتورة في دفتر الديون</span>
              </h3>
              <button
                onClick={() => setIsDebtModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-2xl flex items-center justify-between">
              <span className="text-xs text-amber-900 font-bold">مبلغ الفاتورة المراد تسجيله كدين:</span>
              <span className="text-lg font-black text-amber-900">
                {totalAmount.toLocaleString()} {currency}
              </span>
            </div>

            <div className="space-y-3 text-right">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  اختر زبوناً مسجلاً مسبقاً:
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => {
                    setSelectedCustomerId(e.target.value);
                    if (e.target.value) setNewCustomerName('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-slate-50"
                >
                  <option value="">-- اختر من قائمة الزبائن --</option>
                  {debts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (الدين السابق: {c.totalDebt.toLocaleString()} {currency})
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative flex items-center justify-center py-1">
                <div className="border-t border-slate-200 w-full"></div>
                <span className="bg-white px-3 text-[11px] text-slate-400 font-bold absolute">
                  أو زبون جديد
                </span>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  اسم الزبون الجديد:
                </label>
                <input
                  type="text"
                  value={newCustomerName}
                  disabled={Boolean(selectedCustomerId)}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="مثال: يوسف المقاول أو أم محمد"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  رقم الهاتف (اختياري لتذكير الواتساب):
                </label>
                <input
                  type="tel"
                  value={newCustomerPhone}
                  disabled={Boolean(selectedCustomerId)}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none disabled:bg-slate-100 text-left dir-ltr"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  ملاحظة عن الدين:
                </label>
                <input
                  type="text"
                  value={saleNote}
                  onChange={(e) => setSaleNote(e.target.value)}
                  placeholder="مثال: مشتريات منزلية بالآجل"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
              <button
                onClick={() => setIsDebtModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                onClick={handleConfirmDebtCheckout}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-black shadow-sm"
              >
                تأكيد وتسجيل الدين
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
