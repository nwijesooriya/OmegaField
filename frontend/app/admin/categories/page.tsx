"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ProtectedRoute } from "../../../components/auth/ProtectedRoute";
import api, { cachedGet } from "../../../services/api";

interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  active: boolean;
}

const blankCategory = { name: "", slug: "", description: "" };

function toSlug(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [form, setForm] = useState(blankCategory);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadCategories = useCallback(async () => {
    const { data } = await cachedGet<{ data: CategoryRecord[] }>("/categories/admin");
    return data.data;
  }, []);

  const refresh = async () => {
    setLoading(true);
    try {
      setCategories(await loadCategories());
      setError("");
    } catch {
      setError("Categories could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadCategories().then((items) => {
      if (active) {
        setCategories(items);
        setError("");
      }
    }).catch(() => {
      if (active) setError("Categories could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [loadCategories]);

  const visibleCategories = categories.filter((category) =>
    `${category.name} ${category.slug}`.toLowerCase().includes(search.toLowerCase()),
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    const body = { ...form, slug: toSlug(form.slug || form.name) };
    try {
      if (editingId) await api.put(`/categories/${editingId}`, body);
      else await api.post("/categories", body);
      setForm(blankCategory);
      setEditingId(null);
      setSuccess(editingId ? "Category updated." : "Category created.");
      await refresh();
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? "The category could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (category: CategoryRecord) => {
    setError("");
    setSuccess("");
    try {
      await api.put(`/categories/${category.id}`, { active: !category.active });
      setSuccess(category.active ? "Category deactivated." : "Category reactivated.");
      await refresh();
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? "The category could not be changed.");
    }
  };

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <header><h1 className="text-2xl font-bold text-slate-950">Categories</h1><p className="mt-1 text-sm text-slate-600">Manage the categories used to organize published stories.</p></header>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {success && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{success}</p>}

          <form onSubmit={submit} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
            <h2 className="text-lg font-bold md:col-span-2">{editingId ? "Edit category" : "Add category"}</h2>
            <label className="text-sm font-semibold text-slate-700">Name
              <input required maxLength={80} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value, ...(editingId ? {} : { slug: toSlug(event.target.value) }) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
            </label>
            <label className="text-sm font-semibold text-slate-700">URL slug
              <input required maxLength={100} value={form.slug} onChange={(event) => setForm({ ...form, slug: toSlug(event.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
            </label>
            <label className="text-sm font-semibold text-slate-700 md:col-span-2">Description
              <textarea rows={2} maxLength={300} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
            </label>
            <div className="flex gap-3 md:col-span-2">
              <button disabled={busy} className="rounded-md bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : editingId ? "Save category" : "Create category"}</button>
              {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(blankCategory); }} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold">Cancel</button>}
            </div>
          </form>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
              <h2 className="font-bold">All categories</h2>
              <input aria-label="Search categories" placeholder="Search categories" value={search} onChange={(event) => setSearch(event.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            {loading ? <p className="p-5 text-sm text-slate-500">Loading categories…</p> : !visibleCategories.length ? <p className="p-5 text-sm text-slate-500">No categories found.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Slug</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{visibleCategories.map((category) => <tr key={category.id}>
                    <td className="px-4 py-3 font-semibold">{category.name}<p className="mt-1 max-w-md truncate text-xs font-normal text-slate-500">{category.description}</p></td>
                    <td className="px-4 py-3 text-slate-600">{category.slug}</td>
                    <td className="px-4 py-3">{category.active ? "Active" : "Inactive"}</td>
                    <td className="px-4 py-3"><div className="flex gap-3"><button onClick={() => { setEditingId(category.id); setForm({ name: category.name, slug: category.slug, description: category.description }); }} className="font-semibold text-red-700 hover:underline">Edit</button><button onClick={() => void toggleActive(category)} className="font-semibold text-slate-600 hover:underline">{category.active ? "Deactivate" : "Reactivate"}</button></div></td>
                  </tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </ProtectedRoute>
  );
}
