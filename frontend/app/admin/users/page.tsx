"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ProtectedRoute } from "../../../components/auth/ProtectedRoute";
import api, { cachedGet } from "../../../services/api";

interface AdminUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: "ADMIN" | "USER";
  accountStatus: "active" | "disabled";
  createdAt: string | null;
  lastLoginAt: string | null;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [role, setRole] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const pageSize = 20;

  const loadUsers = useCallback(async () => {
    const { data } = await cachedGet<{ data: AdminUser[]; total: number }>("/user", {
        params: { page, limit: pageSize, search, status, role },
      });
    return data;
  }, [page, role, search, status]);

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await loadUsers();
      setUsers(data.data);
      setTotal(data.total);
    } catch {
      setError("Users could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadUsers().then((data) => {
      if (!active) return;
      setUsers(data.data);
      setTotal(data.total);
      setError("");
    }).catch(() => {
      if (active) setError("Users could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [loadUsers]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearch(searchInput.trim());
  };

  const deleteUser = async (user: AdminUser) => {
    if (!window.confirm(`Permanently delete the account for ${user.fullName || user.email}?`)) return;
    setError("");
    setSuccess("");
    try {
      await api.delete(`/user/${user.id}`);
      setSuccess("User account deleted.");
      await refresh();
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? "User account could not be deleted.");
    }
  };

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div><h1 className="text-2xl font-bold text-slate-950">Users</h1><p className="mt-1 text-sm text-slate-600">Manage registered accounts, roles, and access.</p></div>
            <Link href="/admin/users/new" className="rounded-md bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Add user</Link>
          </header>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {success && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{success}</p>}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <form onSubmit={submitSearch} className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
              <input aria-label="Search users" placeholder="Search name or email" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} className="min-w-[220px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <select aria-label="Filter by account status" value={status} onChange={(event) => { setLoading(true); setPage(1); setStatus(event.target.value); }} className="rounded-md border border-slate-300 px-3 py-2 text-sm"><option value="all">All account states</option><option value="active">Active</option><option value="disabled">Disabled</option></select>
              <select aria-label="Filter by role" value={role} onChange={(event) => { setLoading(true); setPage(1); setRole(event.target.value); }} className="rounded-md border border-slate-300 px-3 py-2 text-sm"><option value="all">All roles</option><option value="USER">User</option><option value="ADMIN">Admin</option></select>
              <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Search</button>
            </form>
            {loading ? <p className="p-5 text-sm text-slate-500">Loading users…</p> : !users.length ? <p className="p-5 text-sm text-slate-500">No users match these filters.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Registered</th><th className="px-4 py-3">Last login</th><th className="px-4 py-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">{users.map((user) => <tr key={user.id}>
                    <td className="px-4 py-3"><p className="font-semibold text-slate-900">{user.fullName || user.username}</p><p className="mt-1 text-xs text-slate-500">{user.email}</p></td>
                    <td className="px-4 py-3">{user.role === "ADMIN" ? "Administrator" : "User"}</td>
                    <td className="px-4 py-3">{user.accountStatus === "active" ? "Active" : "Disabled"}</td>
                    <td className="px-4 py-3 text-slate-600">{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "Never"}</td>
                    <td className="px-4 py-3"><div className="flex gap-3"><Link href={`/admin/users/${user.id}`} className="font-semibold text-red-700 hover:underline">Edit</Link><button onClick={() => void deleteUser(user)} className="font-semibold text-slate-600 hover:underline">Delete</button></div></td>
                  </tr>)}</tbody>
                </table>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
              <span className="text-slate-500">{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}` : "0 users"}</span>
              <div className="flex gap-2"><button disabled={page <= 1 || loading} onClick={() => { setLoading(true); setPage((current) => current - 1); }} className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-40">Previous</button><button disabled={page >= pageCount || loading} onClick={() => { setLoading(true); setPage((current) => current + 1); }} className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-40">Next</button></div>
            </div>
          </section>
        </div>
      </main>
    </ProtectedRoute>
  );
}
