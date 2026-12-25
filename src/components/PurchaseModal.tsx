import React, { useMemo, useRef, useState } from 'react';
import { Search, ScanBarcode, Camera, CheckCircle, X, ShoppingCart, AlertCircle } from 'lucide-react';
import { Product } from '../types';
import { ProductImage } from './ProductImage';
import { BarcodeScanner } from './BarcodeScanner';
import { compressImage } from '../lib/imageUtils';
import { describeBlob, rankMatches } from '../lib/imageMatch';
import { getDescriptor } from '../lib/imageStore';

interface PurchaseModalProps {
  products: Product[];
  currency: string;
  onRecordPurchase: (data: { productId: string; quantity: number; costPrice: number; note?: string }) => void;
  onClose: () => void;
}

/**
 * Record a purchase / restock of an EXISTING product.
 * The product can be found by: manual search (always available), barcode scan, or a photo.
 * Finding a product never changes stock: the owner must pick the product, enter quantity and price,
 * and press the confirm button.
 */
export const PurchaseModal: React.FC<PurchaseModalProps> = ({ products, currency, onRecordPurchase, onClose }) => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [note, setNote] = useState('');
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState<{ kind: 'info' | 'error' | 'success'; text: string } | null>(null);
  const [candidates, setCandidates] = useState<Product[] | null>(null);
  const [identifying, setIdentifying] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 30);
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q) || (p.barcode || '').includes(q)
    );
  }, [products, query]);

  const choose = (p: Product) => {
    setSelected(p);
    setCostPrice(p.costPrice ? String(p.costPrice) : '');
    setQuantity('');
    setNote('');
    setMessage(null);
    setCandidates(null);
  };

  const handleBarcode = (code: string) => {
    setScanning(false);
    const clean = code.trim();
    const found = products.find((p) => p.barcode && p.barcode.trim() === clean);
    if (found) {
      choose(found);
      setMessage({ kind: 'info', text: `تم العثور على المنتج بالباركود (${clean}). تأكد أنه المنتج الصحيح ثم أدخل الكمية والسعر.` });
    } else {
      setQuery(clean);
      setMessage({ kind: 'error', text: `لا يوجد منتج بهذا الباركود (${clean}). يمكنك البحث بالاسم من القائمة.` });
    }
  };

  const handlePhoto = async (file?: File) => {
    if (!file) return;
    setIdentifying(true);
    setMessage(null);
    setCandidates(null);
    try {
      const blob = await compressImage(file);
      const q = await describeBlob(blob);
      const withPhoto = products.filter((p) => p.imagePath);
      const known = (
        await Promise.all(
          withPhoto.map(async (p) => {
            const d = await getDescriptor(p.imagePath!);
            return d ? { productId: p.id, descriptor: d } : null;
          })
        )
      ).filter(Boolean) as { productId: string; descriptor: number[] }[];

      if (known.length === 0) {
        setMessage({
          kind: 'error',
          text: withPhoto.length === 0 ? 'لا توجد منتجات لها صور بعد. أضف صوراً للمنتجات أولاً، أو ابحث بالاسم.' : 'صور المنتجات غير متوفرة على هذا الجهاز الآن (تحتاج اتصالاً مرة واحدة). ابحث بالاسم.',
        });
        return;
      }
      const ranked = rankMatches(q, known, 4);
      const list = ranked.map((r) => products.find((p) => p.id === r.productId)!).filter(Boolean);
      if (list.length === 0) {
        setMessage({ kind: 'error', text: 'لم أتعرف على المنتج من الصورة. ابحث عنه بالاسم من القائمة.' });
      } else {
        setCandidates(list);
        setMessage({ kind: 'info', text: 'هذه منتجات محتملة فقط. اختر المنتج الصحيح (أو ابحث بالاسم إذا لم يكن بينها).' });
      }
    } catch {
      setMessage({ kind: 'error', text: 'تعذر تحليل الصورة. ابحث عن المنتج بالاسم.' });
    } finally {
      setIdentifying(false);
    }
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const q = parseFloat(quantity);
    const c = parseFloat(costPrice);
    if (!q || q <= 0) {
      setMessage({ kind: 'error', text: 'الرجاء إدخال كمية صحيحة (أكبر من صفر).' });
      return;
    }
    if (isNaN(c) || c < 0) {
      setMessage({ kind: 'error', text: 'الرجاء إدخال سعر شراء صحيح.' });
      return;
    }
    onRecordPurchase({ productId: selected.id, quantity: q, costPrice: c, note: note.trim() || undefined });
    setMessage({ kind: 'success', text: `تم تسجيل شراء ${q} ${selected.unit || 'قطعة'} من (${selected.name}) وتحديث المخزون.` });
    setSelected(null);
    setQuantity('');
    setCostPrice('');
    setNote('');
    setQuery('');
    setCandidates(null);
  };

  const msgCls =
    message?.kind === 'error'
      ? 'bg-rose-50 border-rose-200 text-rose-700'
      : message?.kind === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : 'bg-sky-50 border-sky-200 text-sky-800';

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl border border-slate-100 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-emerald-600" />
            <span>تسجيل مشتريات (تزويد المخزن)</span>
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 text-sm font-bold" title="إغلاق">
            <X className="w-4 h-4" />
          </button>
        </div>

        {message && (
          <div className={`p-3 rounded-2xl border text-xs font-bold flex items-start gap-2 ${msgCls}`}>
            {message.kind === 'success' ? <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
            <span>{message.text}</span>
          </div>
        )}

        {!selected ? (
          <div className="space-y-3">
            {/* Manual search: always available */}
            <div className="relative">
              <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
              <input
                id="purchase-search-input"
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCandidates(null);
                }}
                placeholder="ابحث باسم المنتج أو الباركود..."
                className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Optional camera helpers */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScanning(true)}
                className="px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ScanBarcode className="w-4 h-4" />
                <span>مسح الباركود</span>
              </button>
              <button
                type="button"
                disabled={identifying}
                onClick={() => photoRef.current?.click()}
                className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Camera className="w-4 h-4" />
                <span>{identifying ? 'جاري التحليل...' : 'التعرف بالتصوير'}</span>
              </button>
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  void handlePhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            {candidates && candidates.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-black text-emerald-800">منتجات محتملة:</span>
                {candidates.map((p) => (
                  <ProductRow key={p.id} product={p} currency={currency} onClick={() => choose(p)} highlight />
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-500">{query.trim() ? 'نتائج البحث:' : 'منتجات المخزن:'}</span>
              {products.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">لا توجد منتجات في المخزن بعد. أضف منتجاً أولاً من زر «إضافة منتج جديد».</p>
              ) : filtered.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">لا توجد منتجات مطابقة للبحث.</p>
              ) : (
                <div className="max-h-64 overflow-y-auto space-y-1.5 pr-0.5">
                  {filtered.map((p) => (
                    <ProductRow key={p.id} product={p} currency={currency} onClick={() => choose(p)} />
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-3.5">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <ProductImage path={selected.imagePath} className="w-14 h-14" />
              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold text-emerald-700">المنتج المختار — تأكد أنه الصحيح</div>
                <div className="font-black text-slate-900 text-sm truncate">{selected.name}</div>
                <div className="text-[11px] text-slate-500">
                  الكمية الحالية: {selected.quantity} {selected.unit || 'قطعة'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setMessage(null);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-bold hover:bg-slate-50"
              >
                تغيير
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">الكمية المشتراة *</label>
                <input
                  id="purchase-quantity-input"
                  type="number"
                  min="0"
                  step="any"
                  required
                  autoFocus
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">سعر الشراء للوحدة ({currency}) *</label>
                <input
                  id="purchase-cost-input"
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">ملاحظة (اختياري)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثال: من المورد أبو أحمد"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <button
              id="confirm-purchase-btn"
              type="submit"
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-md shadow-emerald-600/20 active:scale-95 transition-all"
            >
              تأكيد وتسجيل الشراء
            </button>
          </form>
        )}
      </div>

      {scanning && <BarcodeScanner onDetected={handleBarcode} onClose={() => setScanning(false)} />}
    </div>
  );
};

const ProductRow: React.FC<{ product: Product; currency: string; onClick: () => void; highlight?: boolean }> = ({ product, currency, onClick, highlight }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full flex items-center gap-3 p-2.5 rounded-2xl border text-right transition-colors ${
      highlight ? 'bg-emerald-50/60 border-emerald-200 hover:bg-emerald-100/60' : 'bg-slate-50/70 border-slate-100 hover:bg-slate-100'
    }`}
  >
    <ProductImage path={product.imagePath} className="w-11 h-11" />
    <div className="flex-1 min-w-0">
      <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">{product.name}</div>
      <div className="text-[11px] text-slate-400">
        المخزن: {product.quantity} {product.unit || 'قطعة'} • شراء: {product.costPrice || 0} {currency}
      </div>
    </div>
  </button>
);
