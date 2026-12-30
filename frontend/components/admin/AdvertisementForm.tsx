"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { ImageUploadField } from "./ImageUploadField";
import { AdvertisementSlot } from "../advertisement-slot";
import api, { cachedGet } from "../../services/api";
import type { AdPlacement, Advertisement } from "../../types/news";
import type { ImageAspectRatio, ImageFit } from "../../types/news";

const placements: AdPlacement[] = ["homepage-banner", "homepage-sidebar", "category-sidebar", "article-banner"];

interface AdvertisementFormState {
  title: string;
  advertiser: string;
  image: string;
  imageAspectRatio: ImageAspectRatio;
  imageFit: ImageFit;
  imageAltText: string;
  targetUrl: string;
  placement: AdPlacement;
  startDate: string;
  endDate: string;
  active: boolean;
  priority: number;
}

const emptyForm: AdvertisementFormState = {
  title: "",
  advertiser: "",
  image: "",
  imageAspectRatio: "auto",
  imageFit: "cover",
  imageAltText: "",
  targetUrl: "",
  placement: "homepage-banner",
  startDate: "",
  endDate: "",
  active: true,
  priority: 0,
};

function localDateTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function AdvertisementForm({ advertisementId }: { advertisementId?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<AdvertisementFormState>(emptyForm);
  const [loading, setLoading] = useState(Boolean(advertisementId));
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!advertisementId) return;
    let active = true;
    cachedGet<Advertisement>(`/advertisements/${advertisementId}`).then(({ data }) => {
      if (!active) return;
      setForm({
        title: data.title,
        advertiser: data.advertiser ?? "",
        image: data.image ?? "",
        imageAspectRatio: data.imageAspectRatio ?? "auto",
        imageFit: data.imageFit ?? "cover",
        imageAltText: data.imageAltText ?? data.title,
        targetUrl: data.targetUrl ?? "",
        placement: data.placement,
        startDate: localDateTime(data.startDate),
        endDate: localDateTime(data.endDate),
        active: data.active,
        priority: data.priority ?? 0,
      });
    }).catch(() => {
      if (active) setError("Advertisement could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [advertisementId]);

  const setField = <K extends keyof AdvertisementFormState>(field: K, value: AdvertisementFormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    if (form.startDate && form.endDate && new Date(form.endDate) < new Date(form.startDate)) {
      setError("End date must be on or after the start date.");
      setBusy(false);
      return;
    }
    const body = {
      ...form,
      startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
      endDate: form.endDate ? new Date(form.endDate).toISOString() : null,
    };
    try {
      const response = advertisementId
        ? await api.put<Advertisement>(`/advertisements/${advertisementId}`, body)
        : await api.post<Advertisement>("/advertisements", body);
      setSuccess("Advertisement saved.");
      if (!advertisementId) router.replace(`/admin/advertisements/${response.data.id}`);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? "Advertisement could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const safeTargetUrl = (() => {
    try {
      const url = new URL(form.targetUrl);
      return ["http:", "https:"].includes(url.protocol) ? url.href : undefined;
    } catch {
      return undefined;
    }
  })();

  const preview: Advertisement = {
    id: "preview",
    title: form.title || "Advertisement title",
    advertiser: form.advertiser,
    image: form.image || undefined,
    imageAspectRatio: form.imageAspectRatio,
    imageFit: form.imageFit,
    imageAltText: form.imageAltText || form.title,
    targetUrl: safeTargetUrl,
    placement: form.placement,
    active: true,
  };

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <header className="flex items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-red-700">Advertisement management</p><h1 className="mt-1 text-2xl font-bold text-slate-950">{advertisementId ? "Edit advertisement" : "Add advertisement"}</h1></div><Link href="/admin/advertisements" className="text-sm font-semibold text-slate-600 hover:text-red-700">Back to advertisements</Link></header>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {success && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{success}</p>}
          {loading ? <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading advertisement…</p> : (
            <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <label className="block text-sm font-semibold text-slate-700">Campaign title
                <input required maxLength={160} value={form.title} onChange={(event) => setField("title", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Advertiser
                <input required maxLength={160} value={form.advertiser} onChange={(event) => setField("advertiser", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <ImageUploadField label="Campaign image" value={form.image} onChange={(value) => setField("image", value)} aspectRatio={form.imageAspectRatio} fallbackAspectRatio={form.placement.endsWith("banner") ? "4:1" : "6:5"} onAspectRatioChange={(value) => setField("imageAspectRatio", value)} imageFit={form.imageFit} onImageFitChange={(value) => setField("imageFit", value)} />
              <label className="block text-sm font-semibold text-slate-700">Image alternative text
                <input required maxLength={300} value={form.imageAltText} onChange={(event) => setField("imageAltText", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Destination URL
                <input required type="url" value={form.targetUrl} onChange={(event) => setField("targetUrl", event.target.value)} placeholder="https://example.com" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <div className="grid gap-5 md:grid-cols-2">
                <label className="text-sm font-semibold text-slate-700">Placement
                  <select value={form.placement} onChange={(event) => setField("placement", event.target.value as AdPlacement)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal">
                    {placements.map((placement) => <option key={placement} value={placement}>{placement.replaceAll("-", " ")}</option>)}
                  </select>
                </label>
                <label className="text-sm font-semibold text-slate-700">Priority (0–1000)
                  <input type="number" min={0} max={1000} value={form.priority} onChange={(event) => setField("priority", Number(event.target.value))} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700">Start date and time
                  <input type="datetime-local" value={form.startDate} onChange={(event) => setField("startDate", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700">End date and time
                  <input type="datetime-local" value={form.endDate} onChange={(event) => setField("endDate", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={form.active} onChange={(event) => setField("active", event.target.checked)} /> Campaign is active</label>
              <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-5">
                <button type="button" onClick={() => setPreviewOpen(true)} className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold">Preview advertisement</button>
                <div className="flex gap-3"><Link href="/admin/advertisements" className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold">Cancel</Link><button disabled={busy} className="rounded-md bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">{busy ? "Saving…" : "Save advertisement"}</button></div>
              </div>
            </form>
          )}
          {previewOpen && <div role="dialog" aria-modal="true" aria-labelledby="ad-preview-heading" className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 p-4"><div className="mx-auto my-10 max-w-3xl rounded-xl bg-white p-5 shadow-xl"><div className="mb-5 flex items-center justify-between"><h2 id="ad-preview-heading" className="font-bold">Advertisement preview</h2><button onClick={() => setPreviewOpen(false)} className="rounded border border-slate-300 px-3 py-2 text-sm font-semibold">Close preview</button></div><AdvertisementSlot advertisement={preview} /></div></div>}
        </div>
      </main>
    </ProtectedRoute>
  );
}
