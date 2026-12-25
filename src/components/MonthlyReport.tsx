import React, { useState, useMemo } from 'react';
import { 
  Printer, 
  Calendar, 
  ChevronRight, 
  ChevronLeft, 
  TrendingUp, 
  Banknote, 
  CreditCard, 
  Wallet, 
  FileText, 
  ShoppingBag, 
  BookOpen, 
  CheckCircle2, 
  Info,
  Clock
} from 'lucide-react';
import { Product, DebtCustomer, Sale, ShopSettings } from '../types';

interface MonthlyReportProps {
  sales: Sale[];
  debts: DebtCustomer[];
  products: Product[];
  settings: ShopSettings;
  currency: string;
}

const ARABIC_MONTHS = [
  'يناير (01)',
  'فبراير (02)',
  'مارس (03)',
  'أبريل (04)',
  'مايو (05)',
  'يونيو (06)',
  'يوليو (07)',
  'أغسطس (08)',
  'سبتمبر (09)',
  'أكتوبر (10)',
  'نوفمبر (11)',
  'ديسمبر (12)',
];

export const MonthlyReport: React.FC<MonthlyReportProps> = ({
  sales,
  debts,
  products,
  settings,
  currency,
}) => {
  const currentDate = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth() + 1); // 1-12

  // Month string key for matching YYYY-MM
  const monthKey = useMemo(() => {
    const mm = selectedMonth < 10 ? `0${selectedMonth}` : `${selectedMonth}`;
    return `${selectedYear}-${mm}`;
  }, [selectedYear, selectedMonth]);

  // Navigate to previous month
  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  // Navigate to next month
  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  // Reset to current month
  const handleCurrentMonth = () => {
    setSelectedYear(currentDate.getFullYear());
    setSelectedMonth(currentDate.getMonth() + 1);
  };

  // 1. Filter Sales for this Month
  const monthSales = useMemo(() => {
    return sales.filter((s) => s.status !== 'void' && s.timestamp.startsWith(monthKey));
  }, [sales, monthKey]);

  // Financial KPIs for Sales
  const totalSalesAmount = useMemo(() => {
    return monthSales.reduce((acc, s) => acc + s.totalAmount, 0);
  }, [monthSales]);

  const cashSalesAmount = useMemo(() => {
    return monthSales
      .filter((s) => s.paymentType === 'cash')
      .reduce((acc, s) => acc + s.totalAmount, 0);
  }, [monthSales]);

  const debtSalesAmount = useMemo(() => {
    return monthSales
      .filter((s) => s.paymentType === 'debt')
      .reduce((acc, s) => acc + s.totalAmount, 0);
  }, [monthSales]);

  const totalEstimatedProfit = useMemo(() => {
    return monthSales.reduce((acc, s) => acc + (s.profit || 0), 0);
  }, [monthSales]);

  // 2. Debts and Repayments during this Month
  const monthlyDebtTransactions = useMemo(() => {
    const list: {
      customerId: string;
      customerName: string;
      phone: string;
      type: 'debt_added' | 'payment_made' | 'debt_voided';
      amount: number;
      date: string;
      note: string;
      remainingAfter: number;
      voided?: boolean;
    }[] = [];

    debts.forEach((cust) => {
      cust.transactions.forEach((tx) => {
        if (tx.date.startsWith(monthKey)) {
          list.push({
            customerId: cust.id,
            customerName: cust.name,
            phone: cust.phone,
            type: tx.type,
            amount: tx.amount,
            date: tx.date,
            note: tx.note,
            remainingAfter: tx.remainingAfter,
            voided: tx.voided,
          });
        }
      });
    });

    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [debts, monthKey]);

  // Total collected debts (money customers paid off this month)
  const totalCollectedDebt = useMemo(() => {
    return monthlyDebtTransactions
      .filter((t) => t.type === 'payment_made')
      .reduce((acc, t) => acc + t.amount, 0);
  }, [monthlyDebtTransactions]);

  // Total new debt added this month through debt ledger
  const totalNewDebtAdded = useMemo(() => {
    // debts of cancelled invoices are not new debts
    return monthlyDebtTransactions
      .filter((t) => t.type === 'debt_added' && !t.voided)
      .reduce((acc, t) => acc + t.amount, 0);
  }, [monthlyDebtTransactions]);

  // Net Cash Inflow (Real cash that entered the shop drawer this month: cash sales + debt payments received)
  const totalCashInflow = cashSalesAmount + totalCollectedDebt;

  // Overall current remaining debts in notebook across all customers
  const overallRemainingDebt = useMemo(() => {
    return debts.reduce((acc, c) => acc + c.totalDebt, 0);
  }, [debts]);

  // 3. Top Sold Products in this Month
  const topProducts = useMemo(() => {
    const map: { [name: string]: { name: string; quantity: number; totalRevenue: number } } = {};

    monthSales.forEach((s) => {
      s.items.forEach((it) => {
        if (!map[it.productName]) {
          map[it.productName] = { name: it.productName, quantity: 0, totalRevenue: 0 };
        }
        map[it.productName].quantity += it.quantity;
        map[it.productName].totalRevenue += it.subtotal;
      });
    });

    return Object.values(map).sort((a, b) => b.quantity - a.quantity);
  }, [monthSales]);

  // Trigger Print to PDF
  const handlePrint = () => {
    window.print();
  };

  return (
    <div id="monthly-report-view" className="space-y-6">
      
      {/* Month Selector & Action Bar (Hidden in Print) */}
      <div className="no-print bg-white p-4 sm:p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Title */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-black">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              التقرير الشهري الشامل
            </h2>
            <p className="text-xs text-slate-500">
              تقرير مفصل للمبيعات والأرباح والديون النقدية مع إمكانية الطباعة والحفظ كملف PDF
            </p>
          </div>
        </div>

        {/* Month Selector Controls */}
        <div className="flex flex-wrap items-center gap-2">
          
          <div className="flex items-center gap-1 bg-slate-50 p-1.5 rounded-2xl border border-slate-200">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 rounded-xl hover:bg-white text-slate-600 hover:text-slate-900 transition-colors"
              title="الشهر السابق"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Select Month */}
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              className="bg-white px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {ARABIC_MONTHS.map((name, idx) => (
                <option key={idx + 1} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>

            {/* Select Year */}
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="bg-white px-2 py-1.5 rounded-xl text-xs sm:text-sm font-bold border border-slate-200 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {[2024, 2025, 2026, 2027, 2028].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <button
              onClick={handleNextMonth}
              className="p-1.5 rounded-xl hover:bg-white text-slate-600 hover:text-slate-900 transition-colors"
              title="الشهر التالي"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>

          <button
            onClick={handleCurrentMonth}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
          >
            الشهر الحالي
          </button>

          {/* Print / Save as PDF Button */}
          <button
            onClick={handlePrint}
            id="print-monthly-report-btn"
            className="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-black shadow-md shadow-indigo-600/20 flex items-center gap-2 transition-all active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة التقرير / حفظ كـ PDF</span>
          </button>

        </div>
      </div>

      {/* PDF / Printing Guide Tip (Hidden in Print) */}
      <div className="no-print p-3.5 bg-blue-50/80 border border-blue-200 rounded-2xl flex items-center gap-2.5 text-xs text-blue-900 font-medium">
        <Info className="w-4 h-4 text-blue-600 shrink-0" />
        <span>
          <strong>ملاحظة للطباعة:</strong> عند الضغط على زر الطباعة، يمكنك اختيار <strong>«حفظ بتنسيق PDF» (Save as PDF)</strong> من قائمة الطابعات في متصفحك للحصول على ملف تقرير جاهز للإرسال أو الأرشفة.
        </span>
      </div>

      {/* ========================================================================= */}
      {/* PRINTABLE REPORT DOCUMENT CONTAINER (Designed for A4 Paper & Clean Screen) */}
      {/* ========================================================================= */}
      <div 
        id="monthly-report-container"
        className="bg-white p-6 sm:p-10 rounded-3xl border border-slate-200 shadow-sm space-y-8 print:p-0 print:border-none print:shadow-none"
      >
        
        {/* Document Header */}
        <div className="border-b-2 border-slate-900 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block"></span>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {settings.shopName || 'دكانة حي الصالحين'}
              </h1>
            </div>
            <p className="text-sm text-slate-600 font-bold mt-1">
              {settings.address ? `${settings.address} • ` : ''}{settings.phone ? `هاتف: ${settings.phone}` : 'نظام إدارة الدكان والمبيعات'}
            </p>
          </div>

          <div className="text-left sm:text-left bg-slate-50 print:bg-transparent p-3 rounded-2xl border border-slate-200 print:border-none">
            <span className="text-xs font-bold text-slate-500 block">فترة التقرير الشهري:</span>
            <div className="text-lg sm:text-xl font-black text-indigo-900">
              {ARABIC_MONTHS[selectedMonth - 1].split(' ')[0]} {selectedYear}
            </div>
            <span className="text-[11px] text-slate-400 block mt-0.5 font-mono">
              تاريخ الاستخراج: {new Date().toLocaleDateString('ar-EG')}
            </span>
          </div>
        </div>

        {/* Report Overview Header Banner */}
        <div className="text-center py-2">
          <h2 className="text-lg sm:text-xl font-black text-slate-900">
            التقرير المالي والإداري الشامل لشهر ({ARABIC_MONTHS[selectedMonth - 1].split(' ')[0]} {selectedYear})
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            ملخص حركة المبيعات، الصندوق النقدي، الديون، وأكثر البضائع استهلاكاً
          </p>
        </div>

        {/* Financial KPI Cards Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          
          {/* Total Sales */}
          <div className="print-card bg-slate-50 p-4 rounded-2xl border border-slate-200 text-right">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-600">إجمالي المبيعات</span>
              <ShoppingBag className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900">
              {totalSalesAmount.toLocaleString()}{' '}
              <span className="text-xs font-bold text-slate-500">{currency}</span>
            </div>
            <span className="text-[11px] text-slate-500 block mt-1">
              {monthSales.length} عملية بيع مسجلة
            </span>
          </div>

          {/* Cash Sales */}
          <div className="print-card bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 text-right">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-emerald-800">مبيعات نقدية (كاش)</span>
              <Banknote className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-700">
              {cashSalesAmount.toLocaleString()}{' '}
              <span className="text-xs font-bold text-emerald-600">{currency}</span>
            </div>
            <span className="text-[11px] text-emerald-700 block mt-1">
              دخلت الصندوق فورياً
            </span>
          </div>

          {/* Debt Sales */}
          <div className="print-card bg-rose-50/70 p-4 rounded-2xl border border-rose-200 text-right">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-rose-800">مبيعات مؤجلة (ديون)</span>
              <CreditCard className="w-4 h-4 text-rose-500" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-rose-600">
              {debtSalesAmount.toLocaleString()}{' '}
              <span className="text-xs font-bold text-rose-500">{currency}</span>
            </div>
            <span className="text-[11px] text-rose-600 block mt-1">
              على ذمة الزبائن
            </span>
          </div>

          {/* Estimated Gross Profit */}
          <div className="print-card bg-indigo-50/70 p-4 rounded-2xl border border-indigo-200 text-right">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-indigo-800">الأرباح التقديرية</span>
              <TrendingUp className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-indigo-700">
              {totalEstimatedProfit.toLocaleString()}{' '}
              <span className="text-xs font-bold text-indigo-600">{currency}</span>
            </div>
            <span className="text-[11px] text-indigo-600 block mt-1">
              فارق البيع عن التكلفة
            </span>
          </div>

        </div>

        {/* Secondary KPIs: Cashflow & Debt collections */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 print:gap-2">
          
          <div className="print-card p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-right">
            <span className="text-xs font-bold text-slate-500 block">ديون تم تحصيلها (سداد زبائن):</span>
            <span className="text-lg font-black text-emerald-700">
              +{totalCollectedDebt.toLocaleString()} {currency}
            </span>
            <span className="text-[11px] text-slate-400 block">دفعات نقدية استلمتها من الزبائن هذا الشهر</span>
          </div>

          <div className="print-card p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-right">
            <span className="text-xs font-bold text-slate-500 block">صافي السيولة النقدية الداخلة للدرج:</span>
            <span className="text-lg font-black text-slate-900">
              {totalCashInflow.toLocaleString()} {currency}
            </span>
            <span className="text-[11px] text-slate-400 block">(مبيعات كاش + سداد ديون الزبائن)</span>
          </div>

          <div className="print-card p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-right">
            <span className="text-xs font-bold text-slate-500 block">إجمالي الديون القائمة بالدفتر حالياً:</span>
            <span className="text-lg font-black text-amber-700">
              {overallRemainingDebt.toLocaleString()} {currency}
            </span>
            <span className="text-[11px] text-slate-400 block">مستحقات على جميع الزبائن</span>
          </div>

        </div>

        {/* Section 1: Top 10 Selling Products of the Month */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-600" />
              <span>أكثر البضائع مبيعاً خلال شهر ({ARABIC_MONTHS[selectedMonth - 1].split(' ')[0]})</span>
            </h3>
            <span className="text-xs text-slate-500 font-bold font-mono">
              {topProducts.length} صنف تم بيعه
            </span>
          </div>

          {topProducts.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 font-bold">
              لم تسجل أي مبيعات خلال هذا الشهر المختار
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-100 text-slate-700 font-black border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">اسم المنتج / السلعة</th>
                    <th className="py-2.5 px-3 text-center">الكمية المباعة</th>
                    <th className="py-2.5 px-3 text-left">إجمالي الدخل</th>
                    <th className="py-2.5 px-3 text-left">نسبة المبيعات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topProducts.slice(0, 10).map((prod, idx) => {
                    const percentage = totalSalesAmount > 0 
                      ? ((prod.totalRevenue / totalSalesAmount) * 100).toFixed(1) 
                      : '0';
                    return (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{prod.name}</td>
                        <td className="py-2 px-3 text-center font-black text-emerald-700">
                          {prod.quantity}
                        </td>
                        <td className="py-2 px-3 text-left font-black text-slate-800">
                          {prod.totalRevenue.toLocaleString()} {currency}
                        </td>
                        <td className="py-2 px-3 text-left font-mono text-slate-500 font-bold">
                          {percentage}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Section 2: Debt Notebook Movements for this Month */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-rose-600" />
              <span>حركة دفتر الديون خلال الشهر (تسديدات نقدية وديون جديدة)</span>
            </h3>
            <span className="text-xs text-slate-500 font-bold font-mono">
              {monthlyDebtTransactions.length} حركة مسجلة
            </span>
          </div>

          {monthlyDebtTransactions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 font-bold">
              لا توجد حركات ديون أو سداد مسجلة خلال هذا الشهر
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-100 text-slate-700 font-black border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">التاريخ</th>
                    <th className="py-2.5 px-3">اسم الزبون</th>
                    <th className="py-2.5 px-3">نوع الحركة</th>
                    <th className="py-2.5 px-3">المبلغ</th>
                    <th className="py-2.5 px-3">المتبقي بعد الحركة</th>
                    <th className="py-2.5 px-3">ملاحظات وبيان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlyDebtTransactions.map((tx, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono text-slate-600">{tx.date}</td>
                      <td className="py-2 px-3 font-bold text-slate-900">{tx.customerName}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            tx.type === 'payment_made'
                              ? 'bg-emerald-100 text-emerald-800'
                              : tx.type === 'debt_voided'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {tx.type === 'payment_made' ? 'سداد دفعة نقدية' : tx.type === 'debt_voided' ? 'إلغاء فاتورة' : 'دين مسجل'}
                        </span>
                      </td>
                      <td
                        className={`py-2 px-3 font-black ${
                          tx.type === 'payment_made' ? 'text-emerald-700' : tx.type === 'debt_voided' ? 'text-amber-700' : 'text-rose-700'
                        }`}
                      >
                        {tx.type === 'payment_made' || tx.type === 'debt_voided' ? '-' : '+'}{tx.amount.toLocaleString()} {currency}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-800">
                        {tx.remainingAfter.toLocaleString()} {currency}
                      </td>
                      <td className="py-2 px-3 text-slate-500 text-[11px]">{tx.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Section 3: Monthly Sales Log (Summary Table) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span>سجل المبيعات اليومية لشهر ({ARABIC_MONTHS[selectedMonth - 1].split(' ')[0]})</span>
            </h3>
            <span className="text-xs text-slate-500 font-bold font-mono">
              إجمالي {monthSales.length} عملية
            </span>
          </div>

          {monthSales.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400 font-bold">
              لا توجد عمليات بيع مسجلة لهذا الشهر
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-100 text-slate-700 font-black border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">التاريخ والوقت</th>
                    <th className="py-2.5 px-3">المنتجات والكميات</th>
                    <th className="py-2.5 px-3">طريقة الدفع</th>
                    <th className="py-2.5 px-3 text-left">المبلغ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthSales.slice(0, 25).map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono text-slate-600">
                        {new Date(s.timestamp).toLocaleDateString('ar-EG')} •{' '}
                        {new Date(s.timestamp).toLocaleTimeString('ar-EG', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-2 px-3">
                        {s.items.map((i, idx) => (
                          <span key={idx} className="font-bold text-slate-800 ml-2">
                            {i.productName} ({i.quantity} × {i.unitPrice} {currency})
                          </span>
                        ))}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            s.paymentType === 'cash'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {s.paymentType === 'cash' ? 'نقدي (كاش)' : `دين: ${s.customerName || 'زبون'}`}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-left font-black text-slate-900">
                        {s.totalAmount.toLocaleString()} {currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {monthSales.length > 25 && (
                <div className="p-2 text-center text-xs text-slate-400 font-bold bg-slate-50 rounded-b-xl border-t border-slate-100">
                  تم عرض أول 25 عملية من أصل {monthSales.length} عملية للشهر لتوفير مساحة الطباعة
                </div>
              )}
            </div>
          )}
        </div>

        {/* Official Sign-off & Signature Footer (Shown in Print & On-Screen) */}
        <div className="pt-8 border-t-2 border-slate-200 grid grid-cols-2 sm:grid-cols-3 gap-6 text-center text-xs font-bold text-slate-700">
          <div>
            <span className="text-slate-400 block mb-1">مُعدّ التقرير:</span>
            <span className="text-slate-900 font-black">{settings.shopName || 'إدارة الدكان'}</span>
          </div>

          <div>
            <span className="text-slate-400 block mb-1">اعتماد صاحب الدكان:</span>
            <div className="h-10 border-b border-dashed border-slate-400 flex items-end justify-center pb-1 text-slate-400 text-[11px]">
              (التوقيع)
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <span className="text-slate-400 block mb-1">ختم الدكان:</span>
            <div className="h-10 border border-dashed border-slate-400 rounded-xl flex items-center justify-center text-slate-300 text-[11px]">
              مكان الختم
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
