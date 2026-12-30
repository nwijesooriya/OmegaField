"use client";

import Link from "next/link";
import Image from "next/image";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ProtectedRoute } from "../../../components/auth/ProtectedRoute";
import api, { cachedGet } from "../../../services/api";
import type { AdPlacement, Advertisement } from "../../../types/news";

const placements: AdPlacement[] = ["homepage-banner", "homepage-sidebar", "category-sidebar", "article-banner"];

export default function AdminAdvertisementsPage() {
  const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [placement, setPlacement] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const pageSize = 20;

  const loadAdvertisements = useCallback(async () => {
    const { data } = await cachedGet<{ data: Advertisement[]; total: number }>("/advertisements", {
        params: { page, limit: pageSize, search, status, placement },
      });
    return data;
  }, [page, placement, search, status]);

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await loadAdvertisements();
      setAdvertisements(data.data);
      setTotal(data.total);
    } catch {
      setError("Advertisements could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadAdvertisements().then((data) => {
      if (!active) return;
      setAdvertisements(data.data);
      setTotal(data.total);
      setError("");
    }).catch(() => {
      if (active) setError("Advertisements could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [loadAdvertisements]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  };

  const changeActive = async (advertisement: Advertisement, active: boolean) => {
    setError("");
    setSuccess("");
    try {
      await api.put(`/advertisements/${advertisement.id}`, { active });
      setSuccess(active ? "Advertisement activated." : "Advertisement paused.");
      await refresh();
    } catch {
      setError("Advertisement status could not be changed.");
    }
  };

  const deactivate = async (advertisement: Advertisement) => {
    if (!window.confirm(`Deactivate “${advertisement.title}”? It will stop displaying publicly.`)) return;
    setError("");
    setSuccess("");
    try {
      await api.delete(`/advertisements/${advertisement.id}`);
      setSuccess("Advertisement deactivated.");
      await refresh();
    } catch {
      setError("Advertisement could not be deactivated.");
    }
  };

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div><h1 className="text-2xl font-bold text-slate-950">Advertisements</h1><p className="mt-1 text-sm text-slate-600">Manage campaign assets, locations, and run dates.</p></div>
            <Link href="/admin/advertisements/new" className="rounded-md bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Add advertisement</Link>
          </header>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {success && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{success}</p>}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <form onSubmit={submitSearch} className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
              <input aria-label="Search advertisements" placeholder="Search title or advertiser" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} className="min-w-[220px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <select aria-label="Filter by campaign status" value={status} onChange={(event) => { setLoading(true); setPage(1); setStatus(event.target.value); }} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="all">All campaign states</option><option value="active">Running</option><option value="upcoming">Upcoming</option><option value="expired">Expired</option><option value="paused">Paused</option>
              </select>
              <select aria-label="Filter by placement" value={placement} onChange={(event) => { setLoading(true); setPage(1); setPlacement(event.target.value); }} className="rounded-md border border-slate-300 px-3 py-2 text-sm"><option value="all">All placements</option>{placements.map((item) => <option key={item} value={item}>{item.replaceAll("-", " ")}</option>)}</select>
              <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Search</button>
            </form>
            {loading ? <p className="p-5 text-sm text-slate-500">Loading advertisements…</p> : !advertisements.length ? <p className="p-5 text-sm text-slate-500">No advertisements match these filters.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Campaign</th><th className="px-4 py-3">Placement</th><th className="px-4 py-3">Start / end</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{advertisements.map((advertisement) => {
                    const campaignStatus = advertisement.campaignStatus ?? "unknown";
                    return <tr key={advertisement.id}>
                      <td className="px-4 py-3"><div className="flex items-center gap-3">{advertisement.image && <Image src={advertisement.image} alt="" width={80} height={48} unoptimized className="h-12 w-20 rounded border border-slate-200 object-cover" />}<div><p className="font-semibold text-slate-900">{advertisement.title}</p><p className="text-xs text-slate-500">{advertisement.advertiser || "—"}</p></div></div></td>
                      <td className="px-4 py-3 capitalize">{advertisement.placement.replaceAll("-", " ")}</td>
                      <td className="px-4 py-3 text-slate-600">{advertisement.startDate ? new Date(advertisement.startDate).toLocaleDateString() : "No start"}<br />{advertisement.endDate ? new Date(advertisement.endDate).toLocaleDateString() : "No end"}</td>
                      <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize">{campaignStatus}</span></td>
                      <td className="px-4 py-3"><div className="flex gap-3"><Link href={`/admin/advertisements/${advertisement.id}`} className="font-semibold text-red-700 hover:underline">Edit</Link>{advertisement.active ? <button onClick={() => void changeActive(advertisement, false)} className="font-semibold text-slate-600 hover:underline">Pause</button> : <button onClick={() => void changeActive(advertisement, true)} className="font-semibold text-slate-600 hover:underline">Activate</button>}<button onClick={() => void deactivate(advertisement)} className="font-semibold text-slate-600 hover:underline">Delete</button></div></td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
              <span className="text-slate-500">{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}` : "0 advertisements"}</span>
              <div className="flex gap-2"><button disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => current - 1); }} className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-40">Previous</button><button disabled={page >= pageCount || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }} className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-40">Next</button></div>
            </div>
          </section>
        </div>
      </main>
    </ProtectedRoute>
  );
}
