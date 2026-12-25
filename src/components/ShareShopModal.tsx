import React, { useState } from 'react';
import { Share2, Copy, Check, QrCode, Smartphone, Globe, ShieldCheck, Store, ExternalLink } from 'lucide-react';

interface ShareShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  shopName: string;
}

export const ShareShopModal: React.FC<ShareShopModalProps> = ({
  isOpen,
  onClose,
  shopName,
}) => {
  if (!isOpen) return null;

  const [copied, setCopied] = useState(false);

  // Determine the shareable app URL: prefer current window location origin + pathname
  const currentUrl = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  const handleNativeShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'تطبيق دكانتك - نظام إدارة الدكاكين والمتاجر',
        text: `جرب تطبيق دكانتك لإدارة المبيعات والديون والمخزون! يمكنك فتح حساب خاص بدكانتك بكل سهولة وحماية تامة:`,
        url: currentUrl,
      }).catch(() => {
        // Fallback to copy
        handleCopyLink();
      });
    } else {
      handleCopyLink();
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 space-y-5">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-black">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-lg text-slate-900">
                مشاركة تطبيق «دكانتك»
              </h3>
              <p className="text-xs text-slate-500">
                طريقة إرسال وتثبيت التطبيق لأصحاب الدكاكين المحيطة بك
              </p>
            </div>
          </div>

          <button 
            onClick={onClose} 
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 font-bold text-sm"
          >
            ✕
          </button>
        </div>

        {/* Highlight Banner */}
        <div className="p-3.5 bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-start gap-2.5 text-xs text-emerald-950">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-black block text-emerald-900">كل دكانة حسابها مستقل تماماً بكلمة مرور:</span>
            <span className="text-emerald-850">
              عندما يدخل أي صاحب دكان عبر الرابط، يضغط على <strong>«فتح حساب لدكانة جديدة»</strong> ليحدد اسمه وكلمة مروره، ولن يستطيع رؤية مبيعاتك أو ديونك أبداً.
            </span>
          </div>
        </div>

        {/* Link Box with Copy Button */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700 block">رابط التطبيق للمشاركة:</label>
          <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-2xl border border-slate-200">
            <input
              type="text"
              readOnly
              value={currentUrl}
              className="flex-1 bg-transparent px-2 text-xs font-mono text-slate-700 focus:outline-none select-all dir-ltr text-left"
            />
            <button
              onClick={handleCopyLink}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-black flex items-center gap-1.5 shrink-0 transition-colors shadow-sm"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'تم النسخ!' : 'نسخ الرابط'}</span>
            </button>
          </div>
        </div>

        {/* Share Steps for Other Shop Owners */}
        <div className="space-y-2.5 pt-2">
          <h4 className="text-xs font-black text-slate-800">خطوات بسيطة لأي صاحب دكان يصله الرابط:</h4>
          
          <div className="space-y-2 text-xs text-slate-600">
            <div className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 font-black flex items-center justify-center shrink-0 text-[11px]">1</span>
              <span><strong>فتح الرابط:</strong> يفتح الرابط من هاتفه أو جهازه (واتساب، تيليجرام، أو المتصفح).</span>
            </div>

            <div className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 font-black flex items-center justify-center shrink-0 text-[11px]">2</span>
              <span><strong>إنشاء حسابه:</strong> يضغط على «تبديل الدكان» ثم «فتح حساب لدكانة جديدة» ويكتب اسم دكانه وكلمة مرور خاصة به.</span>
            </div>

            <div className="flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 font-black flex items-center justify-center shrink-0 text-[11px]">3</span>
              <span><strong>إضافة للشاشة الرئيسية (تثبيت كتطبيق):</strong> في متصفح الهاتف (Chrome أو Safari) يضغط على خيارات المتصفح ثم «إضافة إلى الشاشة الرئيسية» (Add to Home screen) ليتحول لأيقونة تطبيق مباشر على شاشة جواله!</span>
            </div>
          </div>
        </div>

        {/* Direct Action Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row gap-2">
          <button
            onClick={handleNativeShare}
            className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 active:scale-95 transition-all"
          >
            <Share2 className="w-4 h-4" />
            <span>إرسال الرابط عبر واتساب / التطبيقات</span>
          </button>

          <button
            onClick={onClose}
            className="py-3 px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold transition-colors"
          >
            إغلاق
          </button>
        </div>

      </div>
    </div>
  );
};
