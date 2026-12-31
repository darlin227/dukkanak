import React, { useMemo, useRef, useState } from 'react';
import { Upload, X, AlertTriangle, CheckCircle } from 'lucide-react';
import { Product, DebtCustomer } from '../types';
import { MAX_FILE_BYTES, ImportPlan, parseBackup, planToOps } from '../lib/backupImport';
import { Op } from '../lib/ops';

interface RestoreBackupModalProps {
  products: Product[];
  debts: DebtCustomer[];
  currency: string;
  onConfirm: (ops: Op[]) => Promise<void>;
  onClose: () => void;
}

/**
 * Safe restore: ADD-ONLY. Shows a preview first and needs an explicit confirmation.
 * Nothing that already exists is deleted or changed; sales, invoices, debt history and photos are not restored.
 */
export const RestoreBackupModal: React.FC<RestoreBackupModalProps> = ({ products, debts, currency, onConfirm, onClose }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [fileName, setFileName] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const existing = useMemo(
    () => ({ productIds: new Set(products.map((p) => p.id)), customerIds: new Set(debts.map((d) => d.id)) }),
    [products, debts]
  );

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setPlan(null);
    setDone(null);
    setUnderstood(false);
    setFileName(file.name);
    if (file.size > MAX_FILE_BYTES) {
      setError('الملف كبير جداً. الحد الأقصى 10 ميغابايت.');
      return;
    }
    const text = await file.text();
    let backupText = text;
    if (file.name.toLowerCase().endsWith('.xls') || text.includes('<Workbook')) {
      try {
        const doc = new DOMParser().parseFromString(text, 'application/xml');
        if (doc.querySelector('parsererror')) throw new Error('invalid workbook');
        const sheets = Array.from(doc.getElementsByTagName('Worksheet'));
        const rowsFor = (name: string) => {
          const sheet = sheets.find((s) => s.getAttribute('ss:Name') === name || s.getAttribute('Name') === name);
          if (!sheet) return [];
          return Array.from(sheet.getElementsByTagName('Row')).map((row) =>
            Array.from(row.getElementsByTagName('Cell')).map((cell) => cell.getElementsByTagName('Data')[0]?.textContent || '')
          );
        };
        const productsRows = rowsFor('المنتجات');
        const debtsRows = rowsFor('الزبائن والديون');
        const products = productsRows.slice(1).filter((r) => r.length >= 9).map((r) => ({
          id: r[0], name: r[1], category: r[2], price: Number(r[3]), costPrice: Number(r[4]),
          quantity: Number(r[5]), minQuantityAlert: Number(r[6]), barcode: r[7] || undefined, unit: r[8],
        }));
        const debts = debtsRows.slice(1).filter((r) => r.length >= 5).map((r) => ({
          id: r[0], name: r[1], phone: r[2], totalDebt: Number(r[3]), notes: r[4] || undefined,
        }));
        if (products.length === 0 && debts.length === 0) throw new Error('empty workbook');
        backupText = JSON.stringify({ products, debts });
      } catch {
        setError('تعذر قراءة ملف Excel. تأكد أنه نسخة احتياطية صادرة من دكانك.');
        return;
      }
    }
    const res = parseBackup(backupText, existing);
    if (!res.ok) setError(res.error);
    else setPlan(res.plan);
  };

  const handleConfirm = async () => {
    if (!plan || !understood) return;
    setBusy(true);
    try {
      await onConfirm(planToOps(plan));
      setDone(`تمت إضافة ${plan.products.length} منتج و${plan.customers.length} زبون. ستظهر على كل الأجهزة بعد المزامنة.`);
      setPlan(null);
    } catch {
      setError('تعذر حفظ البيانات على هذا الجهاز. لم يتم استيراد أي شيء.');
    } finally {
      setBusy(false);
    }
  };

  const totalDebt = plan ? plan.customers.reduce((a, c) => a + c.initialDebt, 0) : 0;

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl p-5 sm:p-6 shadow-2xl border border-slate-100 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
            <Upload className="w-5 h-5 text-emerald-600" />
            <span>استيراد من نسخة احتياطية (إضافة فقط)</span>
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600" title="إغلاق">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold space-y-1 leading-relaxed">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>قبل المتابعة</span>
          </div>
          <p>• يتم إضافة المنتجات والزبائن الجدد فقط، ولا يُحذف أو يُعدَّل أي شيء موجود حالياً.</p>
          <p>• العناصر الموجودة مسبقاً (بنفس الرمز) يتم تخطيها، فلا يتكرر أي شيء إذا استوردت الملف مرتين.</p>
          <p>• المبيعات والفواتير وسجل حركات الديون والصور لا تُستعاد.</p>
          <p>• الإضافة ستظهر على جميع الأجهزة المرتبطة بهذا الحساب.</p>
        </div>

        {done && (
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-start gap-2">
            <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{done}</span>
          </div>
        )}
        {error && <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">{error}</div>}

        <div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-200 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{fileName ? `الملف: ${fileName} (اختيار ملف آخر)` : 'اختيار ملف النسخة الاحتياطية (Excel أو JSON)'}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xls,.xml,.json,application/json,application/vnd.ms-excel"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        {plan && (
          <div className="space-y-3">
            <div className="text-xs font-black text-slate-800">معاينة ما سيتم إضافته:</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                <div className="text-emerald-700 font-bold">منتجات جديدة</div>
                <div className="font-black text-lg text-slate-900">{plan.products.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                <div className="text-emerald-700 font-bold">زبائن جدد</div>
                <div className="font-black text-lg text-slate-900">{plan.customers.length}</div>
                {totalDebt > 0 && (
                  <div className="text-[11px] text-slate-500">أرصدة افتتاحية: {totalDebt.toLocaleString()} {currency}</div>
                )}
              </div>
            </div>
            <div className="text-[11px] text-slate-500 space-y-0.5">
              {plan.skippedExistingProducts + plan.skippedExistingCustomers > 0 && (
                <p>سيتم تخطي {plan.skippedExistingProducts} منتج و{plan.skippedExistingCustomers} زبون موجودين مسبقاً.</p>
              )}
              {plan.invalidProducts + plan.invalidCustomers > 0 && (
                <p className="text-rose-600 font-bold">عناصر غير صالحة سيتم تجاهلها: {plan.invalidProducts} منتج و{plan.invalidCustomers} زبون.</p>
              )}
              {plan.ignoredSales > 0 && <p>لن يتم استيراد {plan.ignoredSales} عملية بيع موجودة في الملف.</p>}
              {(plan.exportDate || plan.shopName) && (
                <p>
                  النسخة: {plan.shopName || ''} {plan.exportDate ? `(${plan.exportDate})` : ''}
                </p>
              )}
            </div>

            {plan.products.length > 0 && (
              <div className="rounded-2xl border border-slate-100 overflow-hidden">
                <table className="w-full text-[11px] text-right">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="p-2">المنتج</th>
                      <th className="p-2">الكمية</th>
                      <th className="p-2">السعر</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {plan.products.slice(0, 8).map((p) => (
                      <tr key={p.id}>
                        <td className="p-2 font-bold text-slate-800">{p.name}</td>
                        <td className="p-2">{p.quantity}</td>
                        <td className="p-2">{p.price} {currency}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {plan.products.length > 8 && <div className="p-2 text-[11px] text-slate-400 text-center">... و{plan.products.length - 8} منتج آخر</div>}
              </div>
            )}

            <label className="flex items-start gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="mt-0.5 accent-emerald-600" />
              <span>أفهم أن هذه الإضافة ستظهر على جميع أجهزة هذا الحساب، وأنها لا تحذف أو تعدّل أي بيانات موجودة.</span>
            </label>

            <button
              id="confirm-restore-btn"
              type="button"
              disabled={!understood || busy}
              onClick={handleConfirm}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-sm shadow-md shadow-emerald-600/20 transition-all"
            >
              {busy ? 'جاري الإضافة...' : 'تأكيد وإضافة البيانات'}
            </button>
          </div>
        )}

        <button type="button" onClick={onClose} className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
          إغلاق
        </button>
      </div>
    </div>
  );
};
