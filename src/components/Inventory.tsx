import React, { useState, useMemo } from 'react';
import { Plus, Search, Edit3, Trash2, Package, AlertTriangle, CheckCircle, ArrowUpDown, Filter, Sparkles, ScanBarcode, ShoppingCart } from 'lucide-react';
import { Product } from '../types';
import { PurchaseRecord } from '../lib/ops';
import { ProductImage } from './ProductImage';
import { ImagePicker } from './ImagePicker';
import { BarcodeScanner } from './BarcodeScanner';
import { PurchaseModal } from './PurchaseModal';

interface InventoryProps {
  products: Product[];
  purchases: PurchaseRecord[];
  currency: string;
  onAddProduct: (product: Omit<Product, 'id' | 'updatedAt'>, image?: Blob | null) => void;
  onUpdateProduct: (product: Product, image?: Blob | null) => void;
  onDeleteProduct: (productId: string) => void;
  onQuickStockChange: (productId: string, delta: number) => void;
  onRecordPurchase: (data: { productId: string; quantity: number; costPrice: number; note?: string }) => void;
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
}

export const Inventory: React.FC<InventoryProps> = ({
  products,
  purchases,
  currency,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onQuickStockChange,
  onRecordPurchase,
  isAddModalOpen,
  setIsAddModalOpen,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formImage, setFormImage] = useState<Blob | null>(null);
  const [costEntryMode, setCostEntryMode] = useState<'unit' | 'batch'>('unit');
  const [totalPurchaseCost, setTotalPurchaseCost] = useState('');
  const [isPurchaseOpen, setIsPurchaseOpen] = useState(false);
  const [isScanOpen, setIsScanOpen] = useState(false);

  // Form State for Add / Edit
  const [formData, setFormData] = useState({
    name: '',
    category: 'مواد أساسية',
    price: '',
    costPrice: '',
    quantity: '',
    minQuantityAlert: '5',
    barcode: '',
    unit: 'قطعة',
  });

  // Filters
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.barcode && p.barcode.includes(searchTerm));

      if (!matchSearch) return false;

      if (stockFilter === 'low') {
        return p.quantity > 0 && p.quantity <= (p.minQuantityAlert || 5);
      }
      if (stockFilter === 'out') {
        return p.quantity <= 0;
      }
      return true;
    });
  }, [products, searchTerm, stockFilter]);

  // Totals
  const totalStockItems = products.reduce((acc, p) => acc + p.quantity, 0);
  const totalRetailVal = products.reduce((acc, p) => acc + p.price * p.quantity, 0);
  const totalCostVal = products.reduce((acc, p) => acc + (p.costPrice || 0) * p.quantity, 0);
  const expectedProfit = totalRetailVal - totalCostVal;

  // Open modal for editing
  const handleStartEdit = (product: Product) => {
    setEditingProduct(product);
    setFormImage(null);
    setCostEntryMode('unit');
    setTotalPurchaseCost('');
    setFormData({
      name: product.name,
      category: product.category || 'عام',
      price: product.price.toString(),
      costPrice: product.costPrice ? product.costPrice.toString() : '',
      quantity: product.quantity.toString(),
      minQuantityAlert: product.minQuantityAlert ? product.minQuantityAlert.toString() : '5',
      barcode: product.barcode || '',
      unit: product.unit || 'قطعة',
    });
  };

  // Open modal for adding
  const handleStartAdd = () => {
    setEditingProduct(null);
    setFormImage(null);
    setCostEntryMode('unit');
    setTotalPurchaseCost('');
    setFormData({
      name: '',
      category: 'مواد أساسية',
      price: '',
      costPrice: '',
      quantity: '10',
      minQuantityAlert: '5',
      barcode: '',
      unit: 'قطعة',
    });
    setIsAddModalOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.price) {
      alert('الرجاء كتابة اسم المنتج وسعر البيع بشكل صحيح');
      return;
    }

    const price = parseFloat(formData.price) || 0;
    const quantity = parseInt(formData.quantity) || 0;
    const enteredCost = costEntryMode === 'batch' && !editingProduct
      ? parseFloat(totalPurchaseCost) || 0
      : parseFloat(formData.costPrice) || 0;
    if (costEntryMode === 'batch' && !editingProduct && enteredCost > 0 && quantity <= 0) {
      alert('أدخل عدد القطع في الكمية حتى يتم حساب تكلفة القطعة الواحدة.');
      return;
    }
    const costPrice = costEntryMode === 'batch' && !editingProduct && quantity > 0
      ? Math.round((enteredCost / quantity) * 1000) / 1000
      : enteredCost;
    const minQuantityAlert = parseInt(formData.minQuantityAlert) || 5;

    if (editingProduct) {
      onUpdateProduct({
        ...editingProduct,
        name: formData.name.trim(),
        category: formData.category.trim() || 'عام',
        price,
        costPrice,
        quantity,
        minQuantityAlert,
        barcode: formData.barcode.trim(),
        unit: formData.unit.trim() || 'قطعة',
        updatedAt: new Date().toISOString(),
      }, formImage);
      setEditingProduct(null);
    } else {
      onAddProduct({
        name: formData.name.trim(),
        category: formData.category.trim() || 'عام',
        price,
        costPrice,
        quantity,
        minQuantityAlert,
        barcode: formData.barcode.trim(),
        unit: formData.unit.trim() || 'قطعة',
      }, formImage);
      setIsAddModalOpen(false);
    }
  };

  return (
    <div id="inventory-view" className="space-y-5 animate-in fade-in duration-200">
      
      {/* Top Banner Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm">
        <div className="p-3 bg-slate-50 rounded-xl">
          <span className="text-[11px] font-bold text-slate-400 block">عدد الأصناف</span>
          <span className="text-xl font-black text-slate-800">{products.length} صنف</span>
        </div>
        <div className="p-3 bg-slate-50 rounded-xl">
          <span className="text-[11px] font-bold text-slate-400 block">إجمالي القطع في المخزن</span>
          <span className="text-xl font-black text-slate-800">{totalStockItems.toLocaleString()} قطعة</span>
        </div>
        <div className="p-3 bg-slate-50 rounded-xl">
          <span className="text-[11px] font-bold text-slate-400 block">قيمة المخزن (سعر البيع)</span>
          <span className="text-xl font-black text-emerald-700">{totalRetailVal.toLocaleString()} {currency}</span>
        </div>
        <div className="p-3 bg-slate-50 rounded-xl">
          <span className="text-[11px] font-bold text-slate-400 block">الأرباح المتوقعة للمخزون</span>
          <span className="text-xl font-black text-teal-700">{expectedProfit.toLocaleString()} {currency}</span>
        </div>
      </div>

      {/* Search, Filter & Add Button Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
          <input
            id="inventory-search-input"
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            
            className="w-full pr-10 pl-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          <button
            onClick={() => setStockFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              stockFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            الكل ({products.length})
          </button>
          <button
            onClick={() => setStockFilter('low')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              stockFilter === 'low'
                ? 'bg-amber-500 text-white'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            نقص مخزون ({products.filter((p) => p.quantity > 0 && p.quantity <= (p.minQuantityAlert || 5)).length})
          </button>
          <button
            onClick={() => setStockFilter('out')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              stockFilter === 'out'
                ? 'bg-rose-600 text-white'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
            }`}
          >
            نفدت ({products.filter((p) => p.quantity <= 0).length})
          </button>
        </div>

        {/* Record Purchase Button */}
        <button
          id="record-purchase-btn"
          onClick={() => setIsPurchaseOpen(true)}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>تسجيل مشتريات</span>
        </button>

        {/* Add Product Button */}
        <button
          id="add-product-btn"
          onClick={handleStartAdd}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة منتج جديد</span>
        </button>
      </div>

      {/* Recent purchase history with automatic date and time */}
      {purchases.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">سجل المشتريات</h3>
            <span className="text-[11px] text-slate-400">{purchases.length} عملية</span>
          </div>
          <div className="divide-y divide-slate-100">
            {purchases.slice(0, 8).map((purchase) => (
              <div key={purchase.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{purchase.productName}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{purchase.quantity} قطعة · {purchase.costPrice.toLocaleString()} {currency} للوحدة</p>
                </div>
                <div className="text-left" dir="ltr">
                  <p className="text-xs font-semibold text-slate-700 tabular-nums">{purchase.timestamp ? new Date(purchase.timestamp).toLocaleDateString('en-GB') : '—'}</p>
                  <p className="text-[11px] text-slate-400 tabular-nums">{purchase.timestamp ? new Date(purchase.timestamp).toLocaleTimeString('en-GB', {hour:'2-digit',minute:'2-digit'}) : ''}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="py-16 text-center text-slate-400 space-y-2">
            <Package className="w-12 h-12 stroke-[1.2] mx-auto opacity-50 text-slate-400" />
            <p className="text-sm font-bold text-slate-600">لم يتم العثور على بضائع تطابق البحث</p>
            <p className="text-xs text-slate-400">تأكد من كتابة الاسم بدقة أو أضف منتجاً جديداً للمخزن</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-3.5 sm:px-4">المنتج والباركود</th>
                  <th className="p-3.5 sm:px-4">التصنيف</th>
                  <th className="p-3.5 sm:px-4">سعر البيع</th>
                  <th className="p-3.5 sm:px-4 hidden md:table-cell">التكلفة والربح</th>
                  <th className="p-3.5 sm:px-4">الكمية بالمخزن</th>
                  <th className="p-3.5 sm:px-4">الحالة</th>
                  <th className="p-3.5 sm:px-4 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const isOutOfStock = p.quantity <= 0;
                  const isLow = p.quantity <= (p.minQuantityAlert || 5);
                  const itemProfit = p.price - (p.costPrice || 0);

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3.5 sm:px-4">
                        <div className="flex items-center gap-3">
                          <ProductImage path={p.imagePath} className="w-10 h-10" />
                          <div>
                            <div className="font-bold text-slate-900 text-xs sm:text-sm">{p.name}</div>
                            {p.barcode && (
                              <div className="text-[10px] text-slate-400 mt-0.5">كود: {p.barcode}</div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="p-3.5 sm:px-4">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold">
                          {p.category || 'عام'}
                        </span>
                      </td>

                      <td className="p-3.5 sm:px-4 font-black text-emerald-700">
                        {p.price} <span className="text-[11px] font-normal text-slate-500">{currency}</span>
                      </td>

                      <td className="p-3.5 sm:px-4 hidden md:table-cell text-xs text-slate-500">
                        <div>شراء: {p.costPrice || 0} {currency}</div>
                        <div className="text-teal-700 font-bold text-[11px]">
                          ربح: +{itemProfit} {currency}
                        </div>
                      </td>

                      <td className="p-3.5 sm:px-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => onQuickStockChange(p.id, -1)}
                            className="w-6 h-6 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center font-bold text-xs"
                            title="إنقاص 1"
                          >
                            -
                          </button>
                          <span className={`font-black px-1.5 min-w-7 text-center ${p.quantity < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                            {p.quantity}
                          </span>
                          <button
                            onClick={() => onQuickStockChange(p.id, 1)}
                            className="w-6 h-6 rounded bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center font-bold text-xs"
                            title="زيادة 1"
                          >
                            +
                          </button>
                          <span className="text-[10px] text-slate-400 mr-1">{p.unit || 'قطع'}</span>
                        </div>
                      </td>

                      <td className="p-3.5 sm:px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold inline-block ${
                            isOutOfStock
                              ? 'bg-rose-100 text-rose-700'
                              : isLow
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {p.quantity < 0 ? 'كمية سالبة — راجع المخزون' : isOutOfStock ? 'نفد من المخزن' : isLow ? 'منخفض' : 'متوفر'}
                        </span>
                      </td>

                      <td className="p-3.5 sm:px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleStartEdit(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            title="تعديل المنتج"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`هل أنت متأكد من حذف المنتج (${p.name}) من المخزن؟`)) {
                                onDeleteProduct(p.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="حذف المنتج"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {(isAddModalOpen || editingProduct) && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-emerald-600" />
                <span>{editingProduct ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد للمخزن'}</span>
              </h3>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingProduct(null);
                }}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-3.5 pt-3">
              <ImagePicker newImage={formImage} existingPath={editingProduct?.imagePath} onChange={setFormImage} />

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">اسم المنتج / السلعة *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">التصنيف</label>
                  <input
                    type="text"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">وحدة القياس</label>
                  <input
                    type="text"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">سعر البيع للزبون ({currency}) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold text-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {editingProduct || costEntryMode === 'unit' ? `سعر شراء القطعة الواحدة (${currency})` : `إجمالي سعر شراء الكمية (${currency})`}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={editingProduct || costEntryMode === 'unit' ? formData.costPrice : totalPurchaseCost}
                    onChange={(e) => editingProduct || costEntryMode === 'unit'
                      ? setFormData({ ...formData, costPrice: e.target.value })
                      : setTotalPurchaseCost(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
              {!editingProduct && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-700">طريقة إدخال تكلفة الشراء</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCostEntryMode('unit')}
                      className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${costEntryMode === 'unit' ? 'bg-white text-slate-900 border border-slate-300 shadow-sm' : 'text-slate-500 hover:bg-white'}`}
                    >
                      سعر القطعة
                    </button>
                    <button
                      type="button"
                      onClick={() => setCostEntryMode('batch')}
                      className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${costEntryMode === 'batch' ? 'bg-white text-slate-900 border border-slate-300 shadow-sm' : 'text-slate-500 hover:bg-white'}`}
                    >
                      إجمالي الكمية
                    </button>
                  </div>
                  {costEntryMode === 'batch' && (
                    <div className="text-xs text-slate-600 leading-relaxed">
                      أدخل عدد القطع في خانة «الكمية المتوفرة حالياً» وإجمالي ما دفعته في خانة تكلفة الشراء. سيحسب النظام تكلفة القطعة تلقائياً.
                      {parseInt(formData.quantity) > 0 && parseFloat(totalPurchaseCost) >= 0 && totalPurchaseCost !== '' && (
                        <div className="mt-2 font-bold text-emerald-700">
                          تكلفة القطعة الواحدة: {(Math.round((parseFloat(totalPurchaseCost) / parseInt(formData.quantity)) * 1000) / 1000).toLocaleString()} {currency}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">الكمية المتوفرة حالياً</label>
                  <input
                    type="number"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">تنبيه عند وصول المخزون إلى</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.minQuantityAlert}
                    onChange={(e) => setFormData({ ...formData, minQuantityAlert: e.target.value })}
                    
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">رقم الباركود أو الرمز المختصر (اختياري)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={formData.barcode}
                    onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                    
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setIsScanOpen(true)}
                    className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                    title="مسح الباركود بالكاميرا"
                  >
                    <ScanBarcode className="w-4 h-4" />
                    <span>مسح</span>
                  </button>
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingProduct(null);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-sm"
                >
                  {editingProduct ? 'حفظ التعديلات' : 'إضافة المنتج للمخزن'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {isScanOpen && (
        <BarcodeScanner
          onDetected={(code) => {
            setFormData((f) => ({ ...f, barcode: code }));
            setIsScanOpen(false);
          }}
          onClose={() => setIsScanOpen(false)}
        />
      )}

      {isPurchaseOpen && (
        <PurchaseModal
          products={products}
          currency={currency}
          onRecordPurchase={onRecordPurchase}
          onClose={() => setIsPurchaseOpen(false)}
        />
      )}
    </div>
  );
};
