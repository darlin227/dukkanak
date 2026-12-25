import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface BarcodeScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'];

/**
 * Live barcode scanner.
 * Uses the browser's built-in BarcodeDetector when available (Chrome on Android),
 * otherwise falls back to the free open-source ZXing library (loaded only when needed).
 * Needs camera permission and HTTPS (Netlify provides HTTPS).
 */
export const BarcodeScanner: React.FC<BarcodeScannerProps> = ({ onDetected, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let zxingControls: { stop: () => void } | undefined;

    const done = (code: string) => {
      if (stopped) return;
      stopped = true;
      onDetected(code);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('هذا المتصفح لا يدعم الكاميرا. اكتب الباركود يدوياً.');
        return;
      }
      try {
        const Detector = (window as any).BarcodeDetector;
        if (Detector) {
          let formats = FORMATS;
          try {
            const supported: string[] = await Detector.getSupportedFormats();
            formats = FORMATS.filter((f) => supported.includes(f));
          } catch {
            /* use defaults */
          }
          const detector = new Detector({ formats });
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
          if (stopped) return;
          const video = videoRef.current!;
          video.srcObject = stream;
          await video.play();
          timer = setInterval(async () => {
            try {
              const found = await detector.detect(video);
              if (found.length && found[0].rawValue) done(found[0].rawValue);
            } catch {
              /* keep scanning */
            }
          }, 300);
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          const reader = new BrowserMultiFormatReader();
          zxingControls = await reader.decodeFromVideoDevice(undefined, videoRef.current!, (result) => {
            if (result) done(result.getText());
          });
        }
      } catch (e: any) {
        if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') {
          setError('لم يتم السماح باستخدام الكاميرا. فعّل إذن الكاميرا للموقع من إعدادات المتصفح.');
        } else if (e?.name === 'NotFoundError') {
          setError('لم يتم العثور على كاميرا في هذا الجهاز.');
        } else {
          setError('تعذر تشغيل الكاميرا. يمكنك كتابة الباركود يدوياً.');
        }
      }
    })();

    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      zxingControls?.stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 bg-slate-950/90 z-[60] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-3xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-sm text-slate-900">مسح الباركود بالكاميرا</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500" title="إغلاق">
            <X className="w-4 h-4" />
          </button>
        </div>
        {error ? (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-bold">{error}</div>
        ) : (
          <>
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3]">
              <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
              <div className="absolute inset-x-6 top-1/2 h-0.5 bg-emerald-400/90 shadow-[0_0_8px_#34d399]" />
            </div>
            <p className="text-[11px] text-slate-500 text-center">وجّه الكاميرا نحو الباركود وسيتم التقاطه تلقائياً</p>
          </>
        )}
        <button type="button" onClick={onClose} className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
          إغلاق
        </button>
      </div>
    </div>
  );
};
