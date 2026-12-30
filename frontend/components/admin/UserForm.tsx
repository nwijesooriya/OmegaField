"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import api, { cachedGet } from "../../services/api";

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

interface UserFormState {
  fullName: string;
  email: string;
  role: "ADMIN" | "USER";
  accountStatus: "active" | "disabled";
}

const emptyForm: UserFormState = {
  fullName: "",
  email: "",
  role: "USER",
  accountStatus: "active",
};

export function UserForm({ userId }: { userId?: string }) {
  const [form, setForm] = useState<UserFormState>(emptyForm);
  const [loading, setLoading] = useState(Boolean(userId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [created, setCreated] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    cachedGet<AdminUser>(`/user/${userId}`).then(({ data }) => {
      if (!active) return;
      setForm({
        fullName: data.fullName || data.username,
        email: data.email,
        role: data.role,
        accountStatus: data.accountStatus,
      });
    }).catch(() => {
      if (active) setError("User account could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [userId]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      if (userId) {
        await api.put(`/user/${userId}`, form);
        setSuccess("User account updated.");
      } else {
        const { data } = await api.post<{ user: AdminUser; temporaryPassword: string }>("/user", {
          fullName: form.fullName,
          email: form.email,
          role: form.role,
        });
        setTemporaryPassword(data.temporaryPassword);
        setCreated(true);
        setSuccess(`Account created for ${data.user.fullName}.`);
      }
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? "User account could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setSuccess("Temporary password copied. Share it securely with the new user.");
    } catch {
      setError("Could not copy the password. Select and copy it manually.");
    }
  };

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl space-y-6">
          <header className="flex items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-red-700">User management</p><h1 className="mt-1 text-2xl font-bold text-slate-950">{userId ? "Edit user" : "Add user"}</h1></div><Link href="/admin/users" className="text-sm font-semibold text-slate-600 hover:text-red-700">Back to users</Link></header>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {success && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{success}</p>}
          {loading ? <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading user…</p> : (
            <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <label className="block text-sm font-semibold text-slate-700">Full name
                <input required maxLength={120} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Email
                <input required type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="text-sm font-semibold text-slate-700">Role
                  <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as UserFormState["role"] })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"><option value="USER">Registered user</option><option value="ADMIN">Administrator</option></select>
                </label>
                {userId && <label className="text-sm font-semibold text-slate-700">Account status
                  <select value={form.accountStatus} onChange={(event) => setForm({ ...form, accountStatus: event.target.value as UserFormState["accountStatus"] })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal"><option value="active">Active</option><option value="disabled">Disabled</option></select>
                </label>}
              </div>
              {!userId && <p className="rounded-md bg-blue-50 p-3 text-sm text-blue-900">A unique temporary password will be generated. The user must change it before accessing the application. No email will be sent.</p>}
              <div className="flex justify-end gap-3 border-t border-slate-200 pt-5"><Link href="/admin/users" className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold">Cancel</Link><button disabled={busy || created} className="rounded-md bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">{busy ? "Saving…" : userId ? "Save user" : "Create user"}</button></div>
            </form>
          )}
          {temporaryPassword && <section className="rounded-xl border border-amber-300 bg-amber-50 p-5">
            <h2 className="font-bold text-amber-950">Copy this temporary password now</h2>
            <p className="mt-1 text-sm text-amber-900">It is shown only in this response and is not stored in plaintext. Share it with the user through a secure channel.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3"><code className="break-all rounded bg-white px-3 py-2 font-mono text-sm">{temporaryPassword}</code><button onClick={() => void copyPassword()} className="rounded-md border border-amber-400 px-3 py-2 text-sm font-semibold text-amber-950">Copy password</button></div>
          </section>}
        </div>
      </main>
    </ProtectedRoute>
  );
}
