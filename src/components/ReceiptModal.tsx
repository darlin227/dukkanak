import React from 'react';
import { Printer, X, Store, CheckCircle, Banknote, CreditCard } from 'lucide-react';
import { Sale, ShopSettings } from '../types';

interface ReceiptModalProps {
  sale: Sale | null;
  settings: ShopSettings;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  sale,
  settings,
  onClose,
}) => {
  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 space-y-4">
        
        {/* Modal Actions */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <span className="text-xs font-bold text-slate-400">فاتورة بيع إلكترونية</span>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-sm font-bold"
          >
            ✕
          </button>
        </div>

        {/* Printable Ticket Receipt Area */}
        <div id="printable-receipt" className="p-4 bg-slate-50 rounded-2xl border border-dashed border-slate-300 font-sans text-xs space-y-3 text-right">
          
          {/* Shop Header */}
          <div className="text-center pb-2 border-b border-dashed border-slate-200">
            <h3 className="font-black text-base text-slate-900">{settings.shopName || 'دكانك'}</h3>
            {settings.phone && <p className="text-[11px] text-slate-500">هاتف: {settings.phone}</p>}
            {settings.address && <p className="text-[10px] text-slate-400">{settings.address}</p>}
          </div>

          {sale.status === 'void' && (
            <div className="text-center py-1.5 rounded-lg bg-amber-100 text-amber-800 font-black text-xs">
              فاتورة ملغاة
            </div>
          )}

          {/* Invoice Info */}
          <div className="flex justify-between text-[11px] text-slate-500">
            <span>رقم الفاتورة: <strong>{sale.invoiceNumber}</strong></span>
            <span>{new Date(sale.timestamp).toLocaleDateString('ar-EG')}</span>
          </div>

          <div className="flex justify-between text-[11px] text-slate-500">
            <span>الزبون: <strong>{sale.customerName || 'زبون نقدي'}</strong></span>
            <span className="font-bold text-slate-700">
              {sale.paymentType === 'cash' ? 'نقدي (كاش)' : 'على الحساب (دين)'}
            </span>
          </div>

          {/* Items List */}
          <div className="pt-2 border-t border-dashed border-slate-200">
            <div className="grid grid-cols-12 font-bold text-[10px] text-slate-400 mb-1">
              <span className="col-span-6">الصنف</span>
              <span className="col-span-2 text-center">الكمية</span>
              <span className="col-span-4 text-left">المجموع</span>
            </div>
            <div className="space-y-1.5 divide-y divide-slate-100">
              {sale.items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 pt-1 text-slate-800">
                  <span className="col-span-6 font-semibold truncate">{item.productName}</span>
                  <span className="col-span-2 text-center">{item.quantity}</span>
                  <span className="col-span-4 text-left font-bold">{item.subtotal} {settings.currency}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Total */}
          <div className="pt-3 border-t-2 border-slate-800 flex justify-between items-center text-sm font-black">
            <span>المجموع النهائي:</span>
            <span className="text-base text-slate-950">
              {sale.totalAmount.toLocaleString()} {settings.currency}
            </span>
          </div>

          {sale.notes && (
            <div className="text-[10px] text-slate-500 bg-white p-2 rounded border border-slate-200">
              ملاحظة: {sale.notes}
            </div>
          )}

          {/* Footer greeting */}
          <div className="text-center pt-2 text-[10px] text-slate-400">
            شكراً لزيارتكم • أهلاً وسهلاً بكم دائماً
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 justify-end pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            إغلاق
          </button>
          <button
            onClick={handlePrint}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>طباعة الفاتورة</span>
          </button>
        </div>

      </div>
    </div>
  );
};
