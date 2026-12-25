import React, { useState } from 'react';
import { Store, Lock, User, ArrowRight, ShieldCheck, PlusCircle, Check, AlertCircle } from 'lucide-react';
import { MIN_PASSWORD_LENGTH } from '../lib/auth';

interface AuthModalProps {
  isOpen: boolean;
  isOnline: boolean;
  /** Resolves to an Arabic error message, or null when the login succeeded. */
  onLogin: (username: string, password: string) => Promise<string | null>;
  /** Resolves to an Arabic error message, or null when the account was created. */
  onRegister: (data: { shopName: string; username: string; password: string; currency: string; phone: string; address: string }) => Promise<string | null>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  isOnline,
  onLogin,
  onRegister,
}) => {
  if (!isOpen) return null;

  const [mode, setMode] = useState<'login' | 'register'>('login');
  
  // Login State
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Register State
  const [regShopName, setRegShopName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCurrency, setRegCurrency] = useState('د.ج');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regError, setRegError] = useState<string | null>(null);

  // Handle Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setBusy(true);
    try {
      const err = await onLogin(loginUsername.trim(), loginPassword.trim());
      if (err) setLoginError(err);
    } finally {
      setBusy(false);
    }
  };

  // Handle Register
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    if (!regShopName.trim()) {
      setRegError('يرجى إدخال اسم الدكان');
      return;
    }

    if (!regUsername.trim() || regUsername.trim().length < 3) {
      setRegError('اسم المستخدم يجب ألا يقل عن 3 أحرف');
      return;
    }

    if (!regPassword.trim() || regPassword.trim().length < MIN_PASSWORD_LENGTH) {
      setRegError(`كلمة المرور يجب أن تتكون من ${MIN_PASSWORD_LENGTH} رموز على الأقل`);
      return;
    }

    setBusy(true);
    try {
      const err = await onRegister({
        shopName: regShopName.trim(),
        username: regUsername.trim(),
        password: regPassword.trim(),
        currency: regCurrency.trim() || 'د.ج',
        phone: regPhone.trim(),
        address: regAddress.trim(),
      });
      if (err) setRegError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 space-y-6">
        
        {/* Top Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shadow-lg shadow-emerald-950/20">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                {mode === 'login' ? 'تسجيل الدخول إلى دكانك' : 'إنشاء حساب دكانة جديدة'}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                تطبيق دكانتك: نظام متعدد المتاجر مع حماية تامة وعزل لكل دكان بكلمة مرور
              </p>
            </div>
          </div>

        </div>

        {/* Security Privacy Notice */}
        <div className="p-3 bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-center gap-2.5 text-emerald-900 text-xs font-bold">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            <strong>خصوصية كاملة:</strong> بيانات ومبيعات وديون كل دكانة محفوظة بشكل مستقل، ولا يمكن لأي دكانة أخرى الوصول إليها. يمكنك الدخول بنفس الحساب من أي جهاز وستظهر نفس البيانات.
          </span>
        </div>

        {/* Tab Toggle: Login vs Register */}
        <div className="flex p-1 bg-slate-100 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setLoginError(null);
            }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            تسجيل الدخول للدكان
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setRegError(null);
            }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            فتح حساب لدكانة جديدة
          </button>
        </div>

        {/* ======================= LOGIN FORM ======================= */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {loginError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-700 text-xs font-bold animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                اسم المستخدم للدكان (أو المعرّف)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="مثال: salehin_shop"
                  className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                كلمة مرور الدكان
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {!isOnline && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-amber-800 text-xs font-bold">
                لا يوجد اتصال بالإنترنت. تسجيل الدخول على هذا الجهاز يحتاج إلى اتصال في المرة الأولى فقط.
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <span>{busy ? 'جاري الدخول...' : 'دخول إلى نظام الدكان'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* ======================= REGISTER FORM ======================= */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            {regError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-700 text-xs font-bold animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{regError}</span>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                اسم الدكان أو المتجر *
              </label>
              <input
                type="text"
                required
                value={regShopName}
                onChange={(e) => setRegShopName(e.target.value)}
                placeholder="مثال: دكانة حي الصالحين، بقالة النور..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  اسم مستخدم خاص بالدكان *
                </label>
                <input
                  type="text"
                  required
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value.replace(/\s+/g, '_'))}
                  placeholder="shop_owner"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none text-left dir-ltr"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  كلمة مرور الحساب *
                </label>
                <input
                  type="password"
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  رمز العملة
                </label>
                <input
                  type="text"
                  value={regCurrency}
                  onChange={(e) => setRegCurrency(e.target.value)}
                  placeholder="د.ج، ر.س، $..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  رقم هاتف الدكان (للوصولات)
                </label>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none text-left dir-ltr"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                العنوان أو الحي
              </label>
              <input
                type="text"
                value={regAddress}
                onChange={(e) => setRegAddress(e.target.value)}
                placeholder="حي الصالحين - الشارع الرئيسي"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-black disabled:opacity-60 text-white font-black text-sm shadow-md shadow-slate-950/20 flex items-center justify-center gap-2 active:scale-95 transition-all mt-2"
            >
              <PlusCircle className="w-4 h-4 text-emerald-400" />
              <span>{busy ? 'جاري إنشاء الحساب...' : 'إنشاء حساب الدكان وبدء الاستخدام'}</span>
            </button>
          </form>
        )}

      </div>
    </div>
  );
};
