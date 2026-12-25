import React, { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon } from 'lucide-react';
import { compressImage } from '../lib/imageUtils';
import { ProductImage } from './ProductImage';

interface ImagePickerProps {
  /** Photo chosen in this form (not saved yet). */
  newImage: Blob | null;
  /** Photo already saved for the product (when editing). */
  existingPath?: string;
  onChange: (blob: Blob) => void;
}

export const ImagePicker: React.FC<ImagePickerProps> = ({ newImage, existingPath, onChange }) => {
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!newImage) {
      setPreview(null);
      return;
    }
    const u = URL.createObjectURL(newImage);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [newImage]);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    try {
      onChange(await compressImage(file));
    } catch {
      setError('تعذر قراءة الصورة. جرّب صورة أخرى.');
    }
  };

  return (
    <div>
      <label className="text-xs font-bold text-slate-700 block mb-1">صورة المنتج (اختياري)</label>
      <div className="flex items-center gap-3">
        {preview ? (
          <img src={preview} alt="" className="w-16 h-16 rounded-xl object-cover bg-slate-100 shrink-0" />
        ) : (
          <ProductImage path={existingPath} className="w-16 h-16" />
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => camRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>التقاط صورة</span>
          </button>
          <button
            type="button"
            onClick={() => galRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 border border-slate-200"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>اختيار من الجهاز</span>
          </button>
        </div>
        <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
        <input ref={galRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {error && <p className="text-[11px] text-rose-600 font-bold mt-1">{error}</p>}
    </div>
  );
};
