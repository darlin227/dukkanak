import React, { useState } from 'react';
import { Clock, Search, Receipt, ArrowUpDown, Banknote, CreditCard, Eye, Trash2 } from 'lucide-react';
import { Sale } from '../types';

interface SalesHistoryProps {
  sales: Sale[];
  currency: string;
  onViewReceipt: (sale: Sale) => void;
  onDeleteSale?: (saleId: string) => void;
}

export const SalesHistory: React.FC<SalesHistoryProps> = ({
  sales,
  currency,
  onViewReceipt,
  onDeleteSale,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'cash' | 'debt'>('all');

  const filteredSales = sales.filter((s) => {
    const matchSearch =
      s.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.customerName && s.customerName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      s.items.some((i) => i.productName.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchSearch) return false;
    if (filterType === 'cash') return s.paymentType === 'cash';
    if (filterType === 'debt') return s.paymentType === 'debt';
    return true;
  });

  const totalSalesVal = filteredSales.reduce((acc, s) => acc + s.totalAmount, 0);

  return (
    <div id="sales-history-view" className="space-y-4 animate-in fade-in duration-200">
      
      {/* Top filter bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث برقم الفاتورة أو اسم الزبون..."
            className="w-full pr-10 pl-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              filterType === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            جميع المبيعات ({sales.length})
          </button>
          <button
            onClick={() => setFilterType('cash')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              filterType === 'cash'
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            نقدي كاش
          </button>
          <button
            onClick={() => setFilterType('debt')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              filterType === 'debt'
                ? 'bg-rose-600 text-white'
                : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
            }`}
          >
            سجل كدين
          </button>
        </div>

        <div className="text-left sm:pr-4 text-xs">
          <span className="text-slate-400 block">إجمالي الفواتير المعروضة:</span>
          <span className="text-base font-black text-slate-900">{totalSalesVal.toLocaleString()} {currency}</span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        {filteredSales.length === 0 ? (
          <div className="py-16 text-center text-slate-400 space-y-2">
            <Clock className="w-10 h-10 stroke-[1.2] mx-auto text-slate-300" />
            <p className="text-sm font-bold text-slate-600">لا توجد عمليات بيع مسجلة بهذا الفلتر</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-3.5 sm:px-4">رقم الفاتورة</th>
                  <th className="p-3.5 sm:px-4">التاريخ والوقت</th>
                  <th className="p-3.5 sm:px-4">الزبون ونوع الدفع</th>
                  <th className="p-3.5 sm:px-4">الأصناف المشتراة</th>
                  <th className="p-3.5 sm:px-4">المبلغ الإجمالي</th>
                  <th className="p-3.5 sm:px-4 text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5 sm:px-4 font-mono font-bold text-slate-800">
                      {sale.invoiceNumber}
                    </td>

                    <td className="p-3.5 sm:px-4 text-slate-500 text-xs">
                      {new Date(sale.timestamp).toLocaleDateString('ar-EG', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>

                    <td className="p-3.5 sm:px-4">
                      <div className="font-bold text-slate-900">
                        {sale.customerName || (sale.paymentType === 'cash' ? 'زبون نقدي' : 'دين')}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md mt-1 ${
                          sale.paymentType === 'cash'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {sale.paymentType === 'cash' ? <Banknote className="w-3 h-3" /> : <CreditCard className="w-3 h-3" />}
                        {sale.paymentType === 'cash' ? 'كاش نقدي' : 'تسجيل دين'}
                      </span>
                    </td>

                    <td className="p-3.5 sm:px-4 text-xs text-slate-600">
                      <div className="line-clamp-1 max-w-xs">
                        {sale.items.map((i) => `${i.productName} (${i.quantity})`).join('، ')}
                      </div>
                    </td>

                    <td className="p-3.5 sm:px-4 font-black text-slate-900 text-sm">
                      {sale.totalAmount.toLocaleString()} {currency}
                    </td>

                    <td className="p-3.5 sm:px-4 text-center">
                      <button
                        onClick={() => onViewReceipt(sale)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>عرض الفاتورة</span>
                      </button>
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
