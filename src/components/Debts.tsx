import React, { useState, useMemo } from 'react';
import { Search, UserPlus, BookOpen, CheckCircle2, Phone, MessageCircle, Plus, Trash2, Calendar, FileText, ArrowDownLeft, ArrowUpRight, Edit2, AlertCircle } from 'lucide-react';
import { DebtCustomer, DebtTransaction } from '../types';

interface DebtsProps {
  debts: DebtCustomer[];
  currency: string;
  shopName: string;
  selectedCustomerId: string | null;
  setSelectedCustomerId: (id: string | null) => void;
  onAddCustomer: (customerData: { name: string; phone: string; initialDebt: number; notes: string }) => void;
  onRecordPayment: (customerId: string, amount: number, note: string) => void;
  onAddDebtTransaction: (customerId: string, amount: number, note: string) => void;
  onSettleFullDebt: (customerId: string) => void;
  onDeleteCustomer: (customerId: string) => void;
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
}

export const Debts: React.FC<DebtsProps> = ({
  debts,
  currency,
  shopName,
  selectedCustomerId,
  setSelectedCustomerId,
  onAddCustomer,
  onRecordPayment,
  onAddDebtTransaction,
  onSettleFullDebt,
  onDeleteCustomer,
  isAddModalOpen,
  setIsAddModalOpen,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unpaid' | 'settled'>('unpaid');

  // Modals inside debts view
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isAddDebtModalOpen, setIsAddDebtModalOpen] = useState(false);
  const [actionAmount, setActionAmount] = useState('');
  const [actionNote, setActionNote] = useState('');

  // Add customer form state
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustInitialDebt, setNewCustInitialDebt] = useState('');
  const [newCustNotes, setNewCustNotes] = useState('');

  // Filtered customer list
  const filteredCustomers = useMemo(() => {
    return debts.filter((c) => {
      const matchSearch =
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.phone && c.phone.includes(searchTerm)) ||
        (c.notes && c.notes.toLowerCase().includes(searchTerm.toLowerCase()));

      if (!matchSearch) return false;

      if (statusFilter === 'unpaid') return c.totalDebt > 0;
      if (statusFilter === 'settled') return c.totalDebt <= 0;
      return true;
    });
  }, [debts, searchTerm, statusFilter]);

  // Selected customer object
  const activeCustomer = useMemo(() => {
    if (!selectedCustomerId) {
      // default to first customer in filtered list
      return filteredCustomers[0] || null;
    }
    return debts.find((c) => c.id === selectedCustomerId) || filteredCustomers[0] || null;
  }, [debts, selectedCustomerId, filteredCustomers]);

  // Totals
  const totalDebts = debts.reduce((acc, c) => acc + c.totalDebt, 0);
  const activeDebtorsCount = debts.filter((c) => c.totalDebt > 0).length;
  const settledCount = debts.filter((c) => c.totalDebt <= 0).length;

  // Handlers
  const handleSaveNewCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) {
      alert('الرجاء إدخال اسم الزبون');
      return;
    }

    onAddCustomer({
      name: newCustName.trim(),
      phone: newCustPhone.trim(),
      initialDebt: parseFloat(newCustInitialDebt) || 0,
      notes: newCustNotes.trim(),
    });

    setNewCustName('');
    setNewCustPhone('');
    setNewCustInitialDebt('');
    setNewCustNotes('');
    setIsAddModalOpen(false);
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer) return;
    const amount = parseFloat(actionAmount);
    if (!amount || amount <= 0) {
      alert('الرجاء إدخال مبلغ صحيح للسداد');
      return;
    }
    onRecordPayment(activeCustomer.id, amount, actionNote.trim() || 'تسديد دفعة نقدية');
    setIsPaymentModalOpen(false);
    setActionAmount('');
    setActionNote('');
  };

  const handleConfirmAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer) return;
    const amount = parseFloat(actionAmount);
    if (!amount || amount <= 0) {
      alert('الرجاء إدخال مبلغ دين صحيح');
      return;
    }
    onAddDebtTransaction(activeCustomer.id, amount, actionNote.trim() || 'سلفة / مشتريات إضافية');
    setIsAddDebtModalOpen(false);
    setActionAmount('');
    setActionNote('');
  };

  // WhatsApp Reminder Link
  const handleSendWhatsApp = (customer: DebtCustomer) => {
    const text = encodeURIComponent(
      `السلام عليكم أخي ${customer.name}، نود تذكيركم بمحبة بأن المبلغ المتبقي في حسابكم لدى (${shopName}) هو: ${customer.totalDebt.toLocaleString()} ${currency}.\nجزاكم الله خيراً وشكراً لتعاملكم الراقي معنا.`
    );
    const cleanPhone = customer.phone.replace(/[^0-9]/g, '');
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(url, '_blank');
  };

  return (
    <div id="debts-view" className="space-y-5 animate-in fade-in duration-200">
      
      {/* Top Banner Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm">
        <div className="p-3 bg-rose-50/70 border border-rose-100 rounded-xl">
          <span className="text-[11px] font-bold text-rose-700 block">إجمالي الديون المستحقة بالدفتر</span>
          <span className="text-xl sm:text-2xl font-black text-rose-600">
            {totalDebts.toLocaleString()} <span className="text-xs font-bold text-slate-600">{currency}</span>
          </span>
        </div>
        <div className="p-3 bg-slate-50 rounded-xl">
          <span className="text-[11px] font-bold text-slate-500 block">الزبائن الذين عليهم مستحقات</span>
          <span className="text-xl sm:text-2xl font-black text-slate-800">{activeDebtorsCount} زبائن</span>
        </div>
        <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl">
          <span className="text-[11px] font-bold text-emerald-700 block">حسابات مسددة بالكامل (خالص)</span>
          <span className="text-xl sm:text-2xl font-black text-emerald-700">{settledCount} زبائن</span>
        </div>
      </div>

      {/* Two Column Layout: Customer List & Detailed Dossier */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        
        {/* Left Column: Customers Directory & Instant Search (5 cols) */}
        <div className="md:col-span-5 bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
          
          {/* Header & Add Button */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-rose-600" />
              <span>سجل الزبائن</span>
            </h3>
            <button
              id="add-customer-btn"
              onClick={() => setIsAddModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-1 shadow-xs active:scale-95 transition-all"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>إضافة زبون</span>
            </button>
          </div>

          {/* Instant Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-400" />
            <input
              id="debts-search-input"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="⚡ بحث فوري باسم الزبون أو الهاتف..."
              className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute left-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setStatusFilter('unpaid')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                statusFilter === 'unpaid'
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              عليهم ديون ({activeDebtorsCount})
            </button>
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              الكل ({debts.length})
            </button>
            <button
              onClick={() => setStatusFilter('settled')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                statusFilter === 'settled'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              خالص ({settledCount})
            </button>
          </div>

          {/* Customers Scroll List */}
          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-0.5">
            {filteredCustomers.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs space-y-1">
                <p className="font-bold">لا يوجد زبائن يطابقون البحث</p>
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setStatusFilter('all');
                  }}
                  className="text-emerald-700 font-bold hover:underline"
                >
                  إلغاء الفلتر
                </button>
              </div>
            ) : (
              filteredCustomers.map((cust) => {
                const isSelected = activeCustomer?.id === cust.id;
                const isSettled = cust.totalDebt <= 0;

                return (
                  <button
                    key={cust.id}
                    id={`debtor-item-${cust.id}`}
                    onClick={() => setSelectedCustomerId(cust.id)}
                    className={`w-full p-3 rounded-2xl border text-right transition-all flex items-center justify-between group ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <div className="pr-1 min-w-0 flex-1">
                      <div className="font-bold text-xs sm:text-sm truncate">
                        {cust.name}
                      </div>
                      <div className={`text-[11px] mt-0.5 truncate ${isSelected ? 'text-slate-400' : 'text-slate-400'}`}>
                        {cust.phone ? `📞 ${cust.phone}` : 'بدون هاتف'}
                        {cust.notes ? ` • ${cust.notes}` : ''}
                      </div>
                    </div>

                    <div className="text-left shrink-0 mr-2">
                      <span
                        className={`text-xs sm:text-sm font-black ${
                          isSelected
                            ? isSettled ? 'text-emerald-300' : 'text-rose-300'
                            : isSettled ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {isSettled ? 'خالص (0)' : `${cust.totalDebt.toLocaleString()} ${currency}`}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

        </div>

        {/* Right Column: Customer Dossier & Account Ledger (7 cols) */}
        <div className="md:col-span-7 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-sm">
          {!activeCustomer ? (
            <div className="py-24 text-center text-slate-400 space-y-2">
              <BookOpen className="w-12 h-12 stroke-[1.2] mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-600">اختر زبوناً من القائمة الجانبية</p>
              <p className="text-xs text-slate-400">لعرض كشف حسابه الكامل وسجل الدفعات أو تسديد دينه</p>
            </div>
          ) : (
            <div className="space-y-6">
              
              {/* Customer Dossier Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-black text-slate-900">{activeCustomer.name}</h2>
                    {activeCustomer.totalDebt <= 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        حساب مسدد بالكامل
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                    {activeCustomer.phone ? (
                      <span className="font-semibold text-slate-700">📞 {activeCustomer.phone}</span>
                    ) : (
                      <span className="text-slate-400">لا يوجد رقم هاتف مسجل</span>
                    )}
                    {activeCustomer.notes && <span>• {activeCustomer.notes}</span>}
                  </p>
                </div>

                {/* Outstanding Amount Highlight Box */}
                <div className="bg-rose-50/80 border border-rose-200/80 px-4 py-2.5 rounded-2xl text-left shrink-0">
                  <span className="text-[11px] font-bold text-rose-700 block">المبلغ المتبقي بذمته:</span>
                  <div className="text-2xl font-black text-rose-600">
                    {activeCustomer.totalDebt.toLocaleString()}{' '}
                    <span className="text-xs font-bold text-slate-500">{currency}</span>
                  </div>
                </div>
              </div>

              {/* Quick Actions Bar */}
              <div className="flex flex-wrap gap-2">
                <button
                  id="debt-repay-btn"
                  onClick={() => {
                    setActionAmount(activeCustomer.totalDebt > 0 ? activeCustomer.totalDebt.toString() : '');
                    setActionNote('تسديد دفعة نقدية');
                    setIsPaymentModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-xs flex items-center gap-1.5 active:scale-95 transition-all"
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>تسديد / قبض دفعة</span>
                </button>

                <button
                  id="debt-full-settle-btn"
                  disabled={activeCustomer.totalDebt <= 0}
                  onClick={() => {
                    if (
                      confirm(
                        `هل تريد تأكيد تسديد كامل حساب الزبون (${activeCustomer.name}) بقيمة ${activeCustomer.totalDebt.toLocaleString()} ${currency} وتصفير الدين؟`
                      )
                    ) {
                      onSettleFullDebt(activeCustomer.id);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none text-slate-800 text-xs font-bold border border-slate-200 flex items-center gap-1.5 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>تسديد كامل الحساب (خالص)</span>
                </button>

                <button
                  id="debt-add-extra-btn"
                  onClick={() => {
                    setActionAmount('');
                    setActionNote('سلفة / مشتريات إضافية');
                    setIsAddDebtModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  <ArrowUpRight className="w-4 h-4 text-rose-400" />
                  <span>إضافة دين جديد</span>
                </button>

                <button
                  id="debt-whatsapp-reminder-btn"
                  onClick={() => handleSendWhatsApp(activeCustomer)}
                  className="px-3.5 py-2.5 rounded-xl bg-green-500 hover:bg-green-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                  title="تجهيز رسالة واتساب مهذبة بتفاصيل الدين"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>تذكير واتساب</span>
                </button>

                <button
                  onClick={() => {
                    if (confirm(`هل أنت متأكد من حذف الزبون (${activeCustomer.name}) وسجل معاملاته نهائياً؟`)) {
                      onDeleteCustomer(activeCustomer.id);
                    }
                  }}
                  className="p-2.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 mr-auto transition-colors"
                  title="حذف الزبون"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Transactions Ledger (كشف الحساب) */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs text-slate-500 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    <span>سجل الحركات والدفعات السابقة (كشف الحساب):</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    {activeCustomer.transactions.length} حركات مسجلة
                  </span>
                </div>

                {activeCustomer.transactions.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs bg-slate-50 rounded-2xl border border-slate-100">
                    لا توجد حركات مسجلة لهذا الزبون حتى الآن
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
                    {activeCustomer.transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs ${
                          tx.type === 'payment_made'
                            ? 'bg-emerald-50/50 border-emerald-100'
                            : tx.type === 'debt_voided'
                            ? 'bg-amber-50/60 border-amber-100'
                            : 'bg-slate-50/80 border-slate-100'
                        }`}
                      >
                        <div className="pr-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-black text-xs ${
                                tx.type === 'payment_made' ? 'text-emerald-700' : 'text-slate-900'
                              }`}
                            >
                              {tx.type === 'payment_made' ? '🟢 تسديد دفعة نقدية' : tx.type === 'debt_voided' ? '🟠 إلغاء فاتورة (تصحيح الدين)' : '🔴 إضافة دين / مشتريات'}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(tx.date).toLocaleDateString('ar-EG')}
                            </span>
                          </div>
                          {tx.note && (
                            <p className="text-[11px] text-slate-500 mt-1">
                              ملاحظة: {tx.note}
                            </p>
                          )}
                          {tx.type === 'debt_added' && tx.voided && (
                            <p className="text-[11px] text-amber-700 font-bold mt-1">فاتورة ملغاة</p>
                          )}
                          {tx.type === 'debt_added' && !tx.voided && (tx.paidAmount ?? 0) > 0 && (
                            <p className="text-[11px] text-emerald-700 font-bold mt-1">
                              سُدّد منها: {(tx.paidAmount ?? 0).toLocaleString()} {currency} • المتبقي منها: {Math.max(0, tx.amount - (tx.paidAmount ?? 0)).toLocaleString()} {currency}
                            </p>
                          )}
                        </div>

                        <div className="text-left shrink-0">
                          <div
                            className={`font-black text-sm ${
                              tx.type === 'payment_made' ? 'text-emerald-700' : tx.type === 'debt_voided' ? 'text-amber-700' : 'text-rose-600'
                            }`}
                          >
                            {tx.type === 'payment_made' || tx.type === 'debt_voided' ? '-' : '+'}
                            {tx.amount.toLocaleString()} {currency}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            المتبقي بعد الحركة: {tx.remainingAfter.toLocaleString()} {currency}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}
        </div>

      </div>

      {/* Add New Customer Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-600" />
                <span>إضافة زبون جديد في دفتر الديون</span>
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveNewCustomer} className="space-y-3.5 pt-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">اسم الزبون الكامل *</label>
                <input
                  type="text"
                  required
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  placeholder="مثال: الحاج مصطفى أو أبو خالد"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">رقم الهاتف (لتذكير الواتساب)</label>
                <input
                  type="tel"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none text-left dir-ltr"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  رصيد الدين الافتتاحي إن وجد ({currency})
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={newCustInitialDebt}
                  onChange={(e) => setNewCustInitialDebt(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-rose-600 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">ملاحظة عن الزبون (العنوان أو التوقيت)</label>
                <input
                  type="text"
                  value={newCustNotes}
                  onChange={(e) => setNewCustNotes(e.target.value)}
                  placeholder="مثال: يسدد أول كل شهر / الورشة المجاورة"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-black shadow-sm"
                >
                  حفظ الزبون بالدفتر
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Partial Repayment Modal */}
      {isPaymentModalOpen && activeCustomer && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
                <span>تسديد دفعة نقدية</span>
              </h3>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="space-y-3.5 pt-3">
              <div className="p-3 bg-slate-50 rounded-2xl text-xs space-y-1">
                <div>الزبون: <strong className="text-slate-900">{activeCustomer.name}</strong></div>
                <div>الدين الحالي المطلوب: <strong className="text-rose-600 font-bold">{activeCustomer.totalDebt.toLocaleString()} {currency}</strong></div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">المبلغ المسدد الآن ({currency}) *</label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="any"
                  value={actionAmount}
                  onChange={(e) => setActionAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-lg font-black text-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">ملاحظة السداد</label>
                <input
                  type="text"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="تسديد دفعة نقدية"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-sm"
                >
                  تأكيد القبض والتسديد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Extra Debt Modal */}
      {isAddDebtModalOpen && activeCustomer && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-rose-600" />
                <span>إضافة دين جديد على الحساب</span>
              </h3>
              <button
                onClick={() => setIsAddDebtModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmAddDebt} className="space-y-3.5 pt-3">
              <div className="p-3 bg-slate-50 rounded-2xl text-xs space-y-1">
                <div>الزبون: <strong className="text-slate-900">{activeCustomer.name}</strong></div>
                <div>الدين الحالي: <strong className="text-rose-600 font-bold">{activeCustomer.totalDebt.toLocaleString()} {currency}</strong></div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">المبلغ المراد إضافته ({currency}) *</label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="any"
                  value={actionAmount}
                  onChange={(e) => setActionAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-lg font-black text-rose-600 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">السبب أو الملاحظة</label>
                <input
                  type="text"
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="مشتريات إضافية أو سلفة"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddDebtModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-black shadow-sm"
                >
                  إضافة الدين
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
