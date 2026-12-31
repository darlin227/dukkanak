import React from 'react';
import { ShoppingCart, Package, BookOpen, Settings, PenLine, FileText, LogOut, ShieldCheck, Share2 } from 'lucide-react';
import { ActiveTab, ShopSettings, ShopAccount } from '../types';
import { ConnectionBadge } from './ConnectionBadge';
import { SyncStatus } from '../lib/syncEngine';

interface HeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  settings: ShopSettings;
  currentAccount: ShopAccount | null;
  onOpenSettings: () => void;
  onLogout: () => void;
  syncStatus: SyncStatus;
  pendingCount: number;
  onSyncNow: () => void;
  onOpenShare: () => void;
  totalDebtsCount: number;
  lowStockCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  settings,
  currentAccount,
  onOpenSettings,
  onLogout,
  syncStatus,
  pendingCount,
  onSyncNow,
  onOpenShare,
  totalDebtsCount,
  lowStockCount,
}) => {
  return (
    <header id="app-header" className="bg-white/95 text-slate-800 border-b border-slate-200 sticky top-0 z-40 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 sm:h-20">
          
          {/* Brand Name & Active Shop Badge */}
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="شعار دكانك" className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl shadow-sm" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-100">
                  دكانتك
                </span>
                <h1 className="text-base sm:text-xl font-black tracking-tight text-slate-900">
                  {settings.shopName || 'دكانتك'}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-100">
                  <ShieldCheck className="w-3 h-3 text-emerald-700" />
                  <span>محمي ومستقل</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium flex items-center gap-1.5">
                <span>المستخدم: <strong className="text-slate-700">{currentAccount?.username || 'مدير الدكان'}</strong></span>
                {settings.phone && <span>• {settings.phone}</span>}
              </p>
              <div className="mt-1">
                <ConnectionBadge status={syncStatus} pending={pendingCount} onClick={onSyncNow} />
              </div>
            </div>
          </div>

          {/* Action Buttons: Share, Switch Shop & Settings */}
          <div className="flex items-center gap-2">
            <button
              id="share-app-btn"
              onClick={onOpenShare}
              className="px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1.5 transition-colors shadow-sm"
              title="مشاركة التطبيق مع الدكاكين المجاورة"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">مشاركة التطبيق</span>
            </button>

            <button
              id="logout-btn"
              onClick={onLogout}
              className="px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center gap-1.5 transition-colors"
              title="تسجيل الخروج من هذا الحساب"
            >
              <LogOut className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden sm:inline">تسجيل الخروج</span>
            </button>

            <button
              id="open-settings-btn"
              onClick={onOpenSettings}
              className="p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1.5 transition-colors shadow-sm"
              title="إعدادات الدكان وكلمة المرور والنسخ الاحتياطي"
            >
              <Settings className="w-4 h-4 text-emerald-100" />
              <span className="hidden sm:inline">إعدادات الدكان</span>
            </button>
          </div>
        </div>

        {/* 4 Professional Management Tabs */}
        <nav className="flex space-x-2 space-x-reverse pb-2 sm:pb-3 overflow-x-auto no-scrollbar">
          
          {/* Tab 1: Record Sale */}
          <button
            id="tab-record-sale"
            onClick={() => setActiveTab('record_sale')}
            className={`px-4 sm:px-6 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 transition-all shrink-0 ${
              activeTab === 'record_sale'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <PenLine className="w-4 h-4 text-emerald-300" />
            <span>تسجيل المبيعات (البيع)</span>
          </button>

          {/* Tab 2: Debts Notebook */}
          <button
            id="tab-debts"
            onClick={() => setActiveTab('debts')}
            className={`px-4 sm:px-6 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 transition-all shrink-0 ${
              activeTab === 'debts'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/20 ring-2 ring-emerald-500/50'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4 text-rose-300" />
            <span>دفتر الديون</span>
            {totalDebtsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                {totalDebtsCount}
              </span>
            )}
          </button>

          {/* Tab 3: Inventory & Products */}
          <button
            id="tab-inventory"
            onClick={() => setActiveTab('inventory')}
            className={`px-4 sm:px-6 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 transition-all shrink-0 ${
              activeTab === 'inventory'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/20 ring-2 ring-emerald-500/50'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Package className="w-4 h-4 text-sky-300" />
            <span>المخزون والبضائع</span>
            {lowStockCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                {lowStockCount}
              </span>
            )}
          </button>

          {/* Tab 4: Comprehensive Monthly Report (PDF) */}
          <button
            id="tab-monthly-report"
            onClick={() => setActiveTab('monthly_report')}
            className={`px-4 sm:px-6 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 transition-all shrink-0 ${
              activeTab === 'monthly_report'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FileText className="w-4 h-4 text-indigo-300" />
            <span>التقرير الشهري (PDF)</span>
          </button>

        </nav>

      </div>
    </header>
  );
};
