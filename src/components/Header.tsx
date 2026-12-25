import React from 'react';
import { Store, ShoppingCart, Package, BookOpen, Settings, PenLine, FileText, LogOut, ShieldCheck, Share2 } from 'lucide-react';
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
    <header id="app-header" className="bg-slate-900 text-white shadow-lg sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 sm:h-20">
          
          {/* Brand Name & Active Shop Badge */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-950/30">
              <Store className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-lg border border-emerald-800/40">
                  دكانتك
                </span>
                <h1 className="text-base sm:text-xl font-black tracking-tight text-white">
                  {settings.shopName || 'دكانتك'}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  <span>محمي ومستقل</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 font-medium flex items-center gap-1.5">
                <span>المستخدم: <strong className="text-slate-200">{currentAccount?.username || 'مدير الدكان'}</strong></span>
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
              className="px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600/90 hover:bg-indigo-600 text-white flex items-center gap-1.5 transition-colors shadow-sm"
              title="مشاركة التطبيق مع الدكاكين المجاورة"
            >
              <Share2 className="w-3.5 h-3.5 text-indigo-100" />
              <span className="hidden sm:inline">مشاركة التطبيق</span>
            </button>

            <button
              id="logout-btn"
              onClick={onLogout}
              className="px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 flex items-center gap-1.5 transition-colors"
              title="تسجيل الخروج من هذا الحساب"
            >
              <LogOut className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">تسجيل الخروج</span>
            </button>

            <button
              id="open-settings-btn"
              onClick={onOpenSettings}
              className="p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-semibold bg-emerald-700/80 hover:bg-emerald-600 text-white flex items-center gap-1.5 transition-colors shadow-sm"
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
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/20 ring-2 ring-emerald-500/50'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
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
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/20 ring-2 ring-indigo-500/50'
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
