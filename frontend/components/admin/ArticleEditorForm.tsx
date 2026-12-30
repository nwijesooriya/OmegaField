"use client";

import Link from "next/link";
import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { ImageUploadField } from "./ImageUploadField";
import { RichTextEditor } from "./RichTextEditor";
import api, { cachedGet } from "../../services/api";
import { imageAspectRatioStyle, imageFitClass } from "../../lib/image-display";
import type { ImageAspectRatio, ImageFit } from "../../types/news";

interface ArticleFormState {
  title: string;
  slug: string;
  shortDescription: string;
  content: string;
  categoryId: string;
  tags: string;
  image: string;
  imageAspectRatio: ImageAspectRatio;
  imageFit: ImageFit;
  imageCaption: string;
  imageAltText: string;
  status: "draft" | "published" | "archived";
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
}

interface CategoryRecord {
  id: string;
  name: string;
}

interface ArticleResponse extends Omit<ArticleFormState, "tags"> {
  id: string;
  categoryId: string;
  tags: string[];
  author: string;
  publishedDate: string | null;
  createdAt: string;
}

const emptyForm: ArticleFormState = {
  title: "",
  slug: "",
  shortDescription: "",
  content: "",
  categoryId: "",
  tags: "",
  image: "",
  imageAspectRatio: "auto",
  imageFit: "cover",
  imageCaption: "",
  imageAltText: "",
  status: "draft",
  featured: false,
  seoTitle: "",
  seoDescription: "",
};

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function ArticleEditorForm({ articleId }: { articleId?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<ArticleFormState>(emptyForm);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [loading, setLoading] = useState(Boolean(articleId));
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const categoryRequest = cachedGet<{ data: CategoryRecord[] }>("/categories");
        const articleRequest = articleId ? cachedGet<ArticleResponse>(`/admin/articles/${articleId}`) : Promise.resolve(null);
        const [categoryResponse, articleResponse] = await Promise.all([categoryRequest, articleRequest]);
        if (!active) return;
        setCategories(categoryResponse.data.data);
        if (articleResponse) {
          const article = articleResponse.data;
          setForm({
            title: article.title,
            slug: article.slug,
            shortDescription: article.shortDescription,
            content: article.content,
            categoryId: article.categoryId,
            tags: article.tags.join(", "),
            image: article.image,
            imageAspectRatio: article.imageAspectRatio ?? "auto",
            imageFit: article.imageFit ?? "cover",
            imageCaption: article.imageCaption ?? "",
            imageAltText: article.imageAltText ?? "",
            status: article.status,
            featured: article.featured,
            seoTitle: article.seoTitle ?? "",
            seoDescription: article.seoDescription ?? "",
          });
          setSlugManuallyEdited(true);
        }
      } catch {
        if (active) setError("The article editor could not load its data.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [articleId]);

  const setField = <K extends keyof ArticleFormState>(field: K, value: ArticleFormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    const body = {
      ...form,
      slug: slugify(form.slug || form.title),
      tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
    };
    try {
      const response = articleId
        ? await api.put<ArticleResponse>(`/admin/articles/${articleId}`, body)
        : await api.post<ArticleResponse>("/admin/articles", body);
      setSuccess(form.status === "published" ? "Article published." : form.status === "archived" ? "Article archived." : "Draft saved.");
      if (!articleId) router.replace(`/admin/articles/${response.data.id}`);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? "The article could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-red-700">Article management</p><h1 className="mt-1 text-2xl font-bold text-slate-950">{articleId ? "Edit article" : "Create article"}</h1></div>
            <Link href="/admin/articles" className="text-sm font-semibold text-slate-600 hover:text-red-700">Back to articles</Link>
          </header>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {success && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{success}</p>}
          {loading ? <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading article…</p> : (
            <form onSubmit={submit} className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <section className="grid gap-5 md:grid-cols-2">
                <h2 className="text-lg font-bold md:col-span-2">Basic information</h2>
                <label className="text-sm font-semibold text-slate-700 md:col-span-2">Article title
                  <input required maxLength={180} value={form.title} onChange={(event) => {
                    const title = event.target.value;
                    setForm((current) => ({ ...current, title, ...(slugManuallyEdited ? {} : { slug: slugify(title) }) }));
                  }} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700 md:col-span-2">URL slug
                  <input required maxLength={180} value={form.slug} onChange={(event) => { setSlugManuallyEdited(true); setField("slug", slugify(event.target.value)); }} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700 md:col-span-2">Short summary
                  <textarea required maxLength={500} rows={3} value={form.shortDescription} onChange={(event) => setField("shortDescription", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700">Category
                  <select required value={form.categoryId} onChange={(event) => setField("categoryId", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal">
                    <option value="">Select a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </label>
                <label className="text-sm font-semibold text-slate-700">Tags
                  <input value={form.tags} onChange={(event) => setField("tags", event.target.value)} placeholder="Cricket, national team, final" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
                <div className="md:col-span-2"><ImageUploadField label="Featured image" value={form.image} onChange={(value) => setField("image", value)} aspectRatio={form.imageAspectRatio} fallbackAspectRatio="3:2" onAspectRatioChange={(value) => setField("imageAspectRatio", value)} imageFit={form.imageFit} onImageFitChange={(value) => setField("imageFit", value)} /></div>
                <label className="text-sm font-semibold text-slate-700">Image caption
                  <input maxLength={300} value={form.imageCaption} onChange={(event) => setField("imageCaption", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700">Image alternative text
                  <input maxLength={300} value={form.imageAltText} onChange={(event) => setField("imageAltText", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
              </section>

              <section className="space-y-3">
                <div><h2 className="text-lg font-bold">Article body</h2><p className="mt-1 text-sm text-slate-500">Use the toolbar for structured headings, lists, links, quotations and tables.</p></div>
                <RichTextEditor value={form.content} onChange={(value) => setField("content", value)} />
              </section>

              <section className="grid gap-5 border-t border-slate-200 pt-5 md:grid-cols-2">
                <h2 className="text-lg font-bold md:col-span-2">Publishing and search</h2>
                <label className="text-sm font-semibold text-slate-700">Publication status
                  <select value={form.status} onChange={(event) => setField("status", event.target.value as ArticleFormState["status"])} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal">
                    <option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={form.featured} onChange={(event) => setField("featured", event.target.checked)} /> Feature this article</label>
                <label className="text-sm font-semibold text-slate-700">SEO title
                  <input maxLength={180} value={form.seoTitle} onChange={(event) => setField("seoTitle", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
                <label className="text-sm font-semibold text-slate-700">SEO description
                  <textarea maxLength={320} rows={2} value={form.seoDescription} onChange={(event) => setField("seoDescription", event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
                </label>
              </section>

              <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-5">
                <button type="button" onClick={() => setPreviewOpen(true)} className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Preview article</button>
                <div className="flex gap-3"><Link href="/admin/articles" className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold">Cancel</Link><button disabled={busy} className="rounded-md bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">{busy ? "Saving…" : form.status === "published" ? "Publish article" : form.status === "archived" ? "Save as archived" : "Save draft"}</button></div>
              </div>
            </form>
          )}

          {previewOpen && <div role="dialog" aria-modal="true" aria-labelledby="article-preview-title" className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 p-4">
            <div className="mx-auto my-6 max-w-4xl rounded-xl bg-white p-5 shadow-xl sm:p-8">
              <div className="mb-6 flex items-center justify-between gap-4"><h2 id="article-preview-title" className="text-xl font-bold">Article preview</h2><button onClick={() => setPreviewOpen(false)} className="rounded border border-slate-300 px-3 py-2 text-sm font-semibold">Close preview</button></div>
              <article className="mx-auto max-w-3xl">
                {form.categoryId && <p className="text-xs font-bold uppercase tracking-widest text-red-700">{categories.find((category) => category.id === form.categoryId)?.name}</p>}
                <h1 className="mt-2 text-3xl font-bold leading-tight">{form.title || "Article title"}</h1>
                <p className="mt-4 text-lg leading-8 text-slate-600">{form.shortDescription}</p>
                {form.image && <div className="relative my-6 w-full overflow-hidden rounded-lg bg-slate-100" style={{ aspectRatio: imageAspectRatioStyle(form.imageAspectRatio, "3:2") }}><Image src={form.image} alt={form.imageAltText} fill unoptimized className={imageFitClass(form.imageFit)} /></div>}
                {form.imageCaption && <p className="-mt-4 mb-5 text-sm text-slate-500">{form.imageCaption}</p>}
                <RichTextEditor value={form.content} onChange={() => undefined} editable={false} />
              </article>
            </div>
          </div>}
        </div>
      </main>
    </ProtectedRoute>
  );
}
