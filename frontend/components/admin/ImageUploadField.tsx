"use client";

import { ChangeEvent, useRef, useState } from "react";
import Image from "next/image";
import { imageAspectRatioOptions, imageAspectRatioStyle, imageFitClass } from "../../lib/image-display";
import api from "../../services/api";
import type { ImageAspectRatio, ImageFit } from "../../types/news";

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  aspectRatio: ImageAspectRatio;
  fallbackAspectRatio: Exclude<ImageAspectRatio, "auto">;
  onAspectRatioChange: (value: ImageAspectRatio) => void;
  imageFit: ImageFit;
  onImageFitChange: (value: ImageFit) => void;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  aspectRatio,
  fallbackAspectRatio,
  onAspectRatioChange,
  imageFit,
  onImageFitChange,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [previewFailed, setPreviewFailed] = useState(false);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPEG, PNG, WebP or GIF image under 5 MB.");
      return;
    }

    setUploading(true);
    setError("");
    const formData = new FormData();
    formData.append("image", file);
    try {
      const { data } = await api.post<{ url: string }>("/admin/uploads", formData);
      setPreviewFailed(false);
      onChange(data.url);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700">{label}</label>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <input value={value} onChange={(event) => { setPreviewFailed(false); onChange(event.target.value); }} placeholder="Paste a direct image URL or upload an image" className="min-w-[220px] flex-1 rounded-md border border-slate-300 px-3 py-2 font-normal" />
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} className="sr-only" />
        <button type="button" disabled={uploading} onClick={() => inputRef.current?.click()} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50">{uploading ? "Uploading…" : "Upload image"}</button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold text-slate-700">Display ratio
          <select value={aspectRatio} onChange={(event) => onAspectRatioChange(event.target.value as ImageAspectRatio)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal">
            {imageAspectRatioOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-700">Image fit
          <select value={imageFit} onChange={(event) => onImageFitChange(event.target.value as ImageFit)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal">
            <option value="cover">Fill frame (crop edges)</option>
            <option value="contain">Show whole image</option>
          </select>
        </label>
      </div>
      {value && !previewFailed && <div className="relative mt-3 w-full max-w-2xl overflow-hidden rounded-md border border-slate-200 bg-slate-100" style={{ aspectRatio: imageAspectRatioStyle(aspectRatio, fallbackAspectRatio) }}><Image src={value} alt="" fill sizes="(max-width: 672px) 100vw, 672px" unoptimized onError={() => setPreviewFailed(true)} className={imageFitClass(imageFit)} /></div>}
      {value && previewFailed && <p role="status" className="mt-3 text-sm text-amber-700">This link did not load as an image. Use a direct image URL, not a webpage or local file path, or upload the image.</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <p className="mt-1 text-xs text-slate-500">JPEG, PNG, WebP or GIF; maximum 5 MB.</p>
    </div>
  );
}
