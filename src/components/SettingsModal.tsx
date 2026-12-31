import React, { useState } from 'react';
import { Settings, Save, Download, Upload, Lock, Check, KeyRound, AlertCircle, Sun, Moon } from 'lucide-react';
import { ShopSettings, ShopAccount } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ShopSettings;
  theme: 'light' | 'dark';
  onThemeChange: (theme: 'light' | 'dark') => void;
  currentAccount: ShopAccount | null;
  onSaveSettings: (settings: ShopSettings) => void;
  onUpdatePassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  onExportBackup: () => void;
  onOpenRestore: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  theme,
  onThemeChange,
  currentAccount,
  onSaveSettings,
  onUpdatePassword,
  onExportBackup,
  onOpenRestore,
}) => {
  if (!isOpen) return null;

  const [formData, setFormData] = useState({ ...settings });

  // Password change state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(formData);
    onClose();
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (!newPassword.trim() || newPassword.trim().length < 6) {
      setPasswordMsg({ type: 'error', text: 'كلمة المرور يجب ألا تقل عن 6 رموز.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'كلمتا المرور غير متطابقتين.' });
      return;
    }

    const result = await onUpdatePassword(newPassword.trim());
    if (result.ok) {
      setPasswordMsg({ type: 'success', text: 'تم تحديث كلمة مرور الدكان بنجاح! استخدمها عند الدخول من أي جهاز.' });
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordMsg(null), 4000);
    } else {
      setPasswordMsg({ type: 'error', text: result.error || 'تعذر تحديث كلمة المرور.' });
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 space-y-5 max-h-[90vh] overflow-y-auto">
        
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-800">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900">
                إعدادات الدكان والحساب
              </h3>
              <p className="text-[11px] text-slate-400">
                الحساب النشط: {currentAccount?.shopName} (@{currentAccount?.username})
              </p>
            </div>
          </div>

          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 font-bold text-sm">
            ✕
          </button>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-slate-800">مظهر التطبيق</h4>
              <p className="text-xs text-slate-500 mt-1">اختاري الوضع المريح لك، وسيتم حفظ اختيارك على هذا الجهاز.</p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-white border border-slate-200 p-1">
              <button type="button" onClick={() => onThemeChange('light')} aria-pressed={theme === 'light'} className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${theme === 'light' ? 'bg-[#356b82] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                <Sun className="w-4 h-4" /> فاتح
              </button>
              <button type="button" onClick={() => onThemeChange('dark')} aria-pressed={theme === 'dark'} className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${theme === 'dark' ? 'bg-[#356b82] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                <Moon className="w-4 h-4" /> ليلي
              </button>
            </div>
          </div>
        </section>

        {/* Shop Settings Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
            <span>بيانات المحل للوصولات والتقارير:</span>
          </h4>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">اسم الدكان أو المحل</label>
            <input
              type="text"
              value={formData.shopName}
              onChange={(e) => setFormData({ ...formData, shopName: e.target.value })}
              
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">رمز العملة المعتمدة</label>
              <input
                type="text"
                value={formData.currency}
                onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">رقم الهاتف للوصولات</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none text-left dir-ltr"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">العنوان أو الحي</label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all"
          >
            <Save className="w-4 h-4 text-emerald-400" />
            <span>حفظ بيانات الدكان</span>
          </button>
        </form>

        {/* Change Password Section */}
        <div className="pt-4 border-t border-slate-100">
          <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5 mb-2">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>تغيير كلمة مرور دكانتك:</span>
          </h4>

          <form onSubmit={handlePasswordChange} className="space-y-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">كلمة المرور الجديدة</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">تأكيد كلمة المرور</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {passwordMsg && (
              <div
                className={`p-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                  passwordMsg.type === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}
              >
                {passwordMsg.type === 'success' ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-400" />
              <span>تحديث كلمة المرور</span>
            </button>
          </form>
        </div>

        {/* Backup & Restore Section */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <h4 className="text-xs font-bold text-slate-700">النسخ الاحتياطي لبيانات هذا الدكان:</h4>
          
          <button
            type="button"
            onClick={onExportBackup}
            className="w-full px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-200 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تحميل نسخة احتياطية (Excel)</span>
          </button>
          <button
            id="open-restore-btn"
            type="button"
            onClick={onOpenRestore}
            className="w-full px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-200 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>استيراد منتجات وزبائن من نسخة احتياطية (Excel أو JSON)</span>
          </button>
          <p className="text-[11px] text-slate-400">
            بياناتك محفوظة تلقائياً في السحابة وتظهر على كل الأجهزة. هذه النسخة للاحتفاظ بها عندك فقط.
          </p>
        </div>

      </div>
    </div>
  );
};
