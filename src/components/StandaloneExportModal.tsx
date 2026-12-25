import React, { useState } from 'react';
import { Copy, Check, Download, FileCode, Smartphone, Monitor, ExternalLink, X } from 'lucide-react';
import { generateStandaloneHtml } from '../utils/generateStandaloneHtml';

interface StandaloneExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  shopName: string;
  currency: string;
}

export const StandaloneExportModal: React.FC<StandaloneExportModalProps> = ({
  isOpen,
  onClose,
  shopName,
  currency,
}) => {
  if (!isOpen) return null;

  const [copied, setCopied] = useState(false);
  const standaloneCode = generateStandaloneHtml(shopName, currency);

  const handleCopy = () => {
    navigator.clipboard.writeText(standaloneCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownload = () => {
    const blob = new Blob([standaloneCode], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dokkan.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl rounded-3xl p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 space-y-5 max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <FileCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900">
                كود ملف HTML مستقل واحد (Offline Single File)
              </h3>
              <p className="text-xs text-slate-500">
                يجمع (HTML + Tailwind CSS + JavaScript + LocalStorage) في ملف واحد جاهز تماماً
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 font-bold text-sm">
            ✕
          </button>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
          <button
            id="copy-html-btn"
            onClick={handleCopy}
            className="p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-700/20 active:scale-95 transition-all"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-200" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'تم نسخ الكود بالكامل إلى الحافظة!' : 'نسخ الكود بالكامل (Copy)'}</span>
          </button>

          <button
            id="download-html-file-btn"
            onClick={handleDownload}
            className="p-3.5 rounded-2xl bg-slate-900 hover:bg-black text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تحميل ملف جاهز (dokkan.html)</span>
          </button>
        </div>

        {/* How to run instructions */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-3 shrink-0 text-xs text-slate-700">
          <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
            <span>🚀</span>
            <span>خطوات بسيطة جداً لتشغيله كأنه تطبيق حقيقي:</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <div className="font-bold text-slate-900 flex items-center gap-1.5 mb-1">
                <Smartphone className="w-4 h-4 text-emerald-600" />
                <span>على هاتف الأندرويد أو الآيفون:</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600 pr-1">
                <li>حمّل الملف أو أرسله لهاتفك عبر الواتساب/البلوتوث.</li>
                <li>افتح الملف بواسطة متصفح Chrome أو Safari.</li>
                <li>اضغط على خيارات المتصفح (ثلاث نقاط أو زر المشاركة).</li>
                <li>اختر <strong>«إضافة إلى الشاشة الرئيسية» (Add to Home screen)</strong>.</li>
                <li>سيظهر رمز التطبيق على شاشة الهاتف ويعمل فوراً بدون إنترنت!</li>
              </ol>
            </div>

            <div className="bg-white p-3 rounded-xl border border-slate-200">
              <div className="font-bold text-slate-900 flex items-center gap-1.5 mb-1">
                <Monitor className="w-4 h-4 text-blue-600" />
                <span>على جهاز الكمبيوتر أو اللابتوب:</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600 pr-1">
                <li>احفظ الملف باسم <code>dokkan.html</code> على سطح المكتب.</li>
                <li>انقر عليه نقراً مزدوجاً (Double-click) ليفتح بأي متصفح.</li>
                <li>سيعمل النظام فوراً ويحفظ كل حركة بيع ودين في جهازك محلياً!</li>
              </ol>
            </div>
          </div>
        </div>

        {/* Code Preview Box */}
        <div className="flex-1 overflow-hidden flex flex-col space-y-1">
          <div className="flex justify-between items-center text-[11px] text-slate-500 px-1">
            <span>معاينة مقتطفات من كود الملف الواحد:</span>
            <span className="font-mono text-[10px] text-slate-400">HTML5 + Tailwind CSS + JS</span>
          </div>
          <div className="flex-1 bg-slate-950 rounded-2xl p-4 overflow-y-auto text-left dir-ltr font-mono text-xs text-emerald-400/90 border border-slate-800 selection:bg-emerald-900 selection:text-white">
            <pre className="whitespace-pre-wrap leading-relaxed">{standaloneCode}</pre>
          </div>
        </div>

      </div>
    </div>
  );
};
