"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ProtectedRoute } from "../../../components/auth/ProtectedRoute";
import api, { cachedGet } from "../../../services/api";

interface ArticleRecord {
  id: string;
  title: string;
  slug: string;
  category: string;
  status: "draft" | "published" | "archived";
  author: string;
  createdAt: string;
  publishedDate: string | null;
  updatedAt: string;
}

interface CategoryRecord {
  id: string;
  name: string;
}

export default function AdminArticlesPage() {
  const [articles, setArticles] = useState<ArticleRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("all");
  const [categoryId, setCategoryId] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const pageSize = 20;

  const loadArticles = useCallback(async () => {
      const [{ data: articleResponse }, { data: categoryResponse }] = await Promise.all([
        cachedGet<{ data: ArticleRecord[]; total: number }>("/admin/articles", {
          params: { page, limit: pageSize, status, categoryId, search },
        }),
        cachedGet<{ data: CategoryRecord[] }>("/categories"),
      ]);
      return { articleResponse, categoryResponse };
  }, [categoryId, page, search, status]);

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const { articleResponse, categoryResponse } = await loadArticles();
      setArticles(articleResponse.data);
      setTotal(articleResponse.total);
      setCategories(categoryResponse.data);
    } catch {
      setError("Articles could not be loaded. Check the backend connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadArticles().then(({ articleResponse, categoryResponse }) => {
      if (!active) return;
      setArticles(articleResponse.data);
      setTotal(articleResponse.total);
      setCategories(categoryResponse.data);
      setError("");
    }).catch(() => {
      if (active) setError("Articles could not be loaded. Check the backend connection and try again.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [loadArticles]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  };

  const archive = async (article: ArticleRecord) => {
    if (!window.confirm(`Archive “${article.title}”? It will no longer appear publicly.`)) return;
    setError("");
    setSuccess("");
    try {
      await api.delete(`/admin/articles/${article.id}`);
      setSuccess("Article archived.");
      await refresh();
    } catch {
      setError("The article could not be archived.");
    }
  };

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div><h1 className="text-2xl font-bold text-slate-950">Articles</h1><p className="mt-1 text-sm text-slate-600">Create, edit, publish, and archive sports news.</p></div>
            <Link href="/admin/articles/new" className="rounded-md bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Create article</Link>
          </header>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {success && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{success}</p>}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <form onSubmit={submitSearch} className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
              <input aria-label="Search articles" placeholder="Search title, summary or tags" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} className="min-w-[220px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <select aria-label="Filter by status" value={status} onChange={(event) => { setLoading(true); setPage(1); setStatus(event.target.value); }} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="all">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
              </select>
              <select aria-label="Filter by category" value={categoryId} onChange={(event) => { setLoading(true); setPage(1); setCategoryId(event.target.value); }} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="all">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
              <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Search</button>
            </form>
            {loading ? <p className="p-5 text-sm text-slate-500">Loading articles…</p> : !articles.length ? <p className="p-5 text-sm text-slate-500">No articles match these filters.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[840px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Article</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Author</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{articles.map((article) => <tr key={article.id}>
                    <td className="px-4 py-3"><p className="font-semibold text-slate-900">{article.title}</p><p className="mt-1 text-xs text-slate-500">/{article.slug}</p></td>
                    <td className="px-4 py-3">{article.category}</td><td className="px-4 py-3">{article.author}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize">{article.status}</span></td>
                    <td className="px-4 py-3 text-slate-600">{article.updatedAt ? new Date(article.updatedAt).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-3"><div className="flex gap-3"><Link href={`/admin/articles/${article.id}`} className="font-semibold text-red-700 hover:underline">Edit</Link>{article.status === "published" && <Link href={`/news/${article.slug}`} target="_blank" className="font-semibold text-slate-600 hover:underline">View</Link>}{article.status !== "archived" && <button onClick={() => void archive(article)} className="font-semibold text-slate-600 hover:underline">Archive</button>}</div></td>
                  </tr>)}</tbody>
                </table>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
              <span className="text-slate-500">{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}` : "0 articles"}</span>
              <div className="flex gap-2"><button disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => current - 1); }} className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-40">Previous</button><button disabled={page >= pageCount || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }} className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-40">Next</button></div>
            </div>
          </section>
        </div>
      </main>
    </ProtectedRoute>
  );
}
