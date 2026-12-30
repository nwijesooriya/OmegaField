"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ProtectedRoute } from "../../components/auth/ProtectedRoute";
import { useAuth } from "../../hooks/useAuth";

export default function ChangePasswordPage() {
  const { user, changePassword } = useAuth();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await changePassword({ currentPassword, newPassword, confirmPassword });
      router.replace(user?.role === "ADMIN" ? "/admin/dashboard" : "/user/dashboard");
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? "Password could not be changed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={["ADMIN", "USER"]}>
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
        <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-red-700">Account security</p><h1 className="mt-1 text-2xl font-bold text-slate-950">Change your password</h1><p className="mt-2 text-sm text-slate-600">{user?.mustChangePassword ? "Set a new password before continuing." : "Choose a new password for your account."}</p></div>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <label className="block text-sm font-semibold text-slate-700">Current or temporary password<input required autoComplete="current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" /></label>
          <label className="block text-sm font-semibold text-slate-700">New password<input required minLength={10} autoComplete="new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" /><span className="mt-1 block text-xs font-normal text-slate-500">Use at least 10 characters.</span></label>
          <label className="block text-sm font-semibold text-slate-700">Confirm new password<input required minLength={10} autoComplete="new-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-normal" /></label>
          <button disabled={busy} className="w-full rounded-md bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">{busy ? "Updating…" : "Update password"}</button>
        </form>
      </main>
    </ProtectedRoute>
  );
}
