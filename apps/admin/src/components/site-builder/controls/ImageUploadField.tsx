'use client';

import React, { useRef, useState } from 'react';
import { Upload, Loader2, Trash2, Image as ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import { uploadSiteAsset } from '@/lib/firestore/siteBuilderService';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  folder = 'site-builder',
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadSiteAsset(file, folder);
      onChange(url);
      toast.success('Imagem enviada ao Firebase Storage!');
    } catch (err) {
      toast.error('Erro no upload', {
        description: err instanceof Error ? err.message : 'Falha ao enviar arquivo.',
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-semibold text-zinc-300">{label}</label>
      <div className="flex items-center gap-2">
        <div className="w-11 h-11 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
          {value ? (
            <img src={value} alt={label} className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="w-4 h-4 text-zinc-600" />
          )}
        </div>

        <input
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... ou envie uma imagem (PNG/JPG/WebP até 5MB)"
          className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
        />

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-amber-500/40 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          <span>Upload</span>
        </button>

        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Remover imagem"
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:text-rose-400 text-zinc-400 cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
