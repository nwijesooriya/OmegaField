"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FileText, Megaphone, Plus, Tag, Users } from "lucide-react";
import { ProtectedRoute } from "../../../components/auth/ProtectedRoute";
import { cachedGet } from "../../../services/api";
import { useAuth } from "../../../hooks/useAuth";

interface DashboardArticle {
  id: string;
  title: string;
  category: string;
  status: string;
  updatedAt?: string;
}

interface DashboardUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  createdAt: string | null;
}

interface DashboardAdvertisement {
  id: string;
  title: string;
  placement: string;
}

interface AdminDashboard {
  totalArticles: number;
  totalUsers: number;
  categories: number;
  activeAdvertisements: number;
  recentArticles: DashboardArticle[];
  recentUsers: DashboardUser[];
  activeAdvertisementList: DashboardAdvertisement[];
}

const quickActions = [
  { label: "Create Article", href: "/admin/articles/new", icon: FileText },
  { label: "Add Advertisement", href: "/admin/advertisements/new", icon: Megaphone },
  { label: "Add User", href: "/admin/users/new", icon: Users },
];

export default function AdminDashboardPage() {
  const { user, loading } = useAuth();
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading || user?.role !== "ADMIN") return;
    let active = true;
    cachedGet<AdminDashboard>("/admin/dashboard")
      .then(({ data }) => {
        if (active) setDashboard(data);
      })
      .catch(() => {
        if (active) setError("Dashboard data could not be loaded. Check the backend connection and try again.");
      });
    return () => {
      active = false;
    };
  }, [loading, user]);

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-700">Fieldline Sports</p>
              <h1 className="mt-1 text-2xl font-bold text-gray-900">Admin Dashboard</h1>
            </div>
            <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-800">ADMIN MODE</span>
          </header>

          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}

          <section aria-label="Dashboard statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Articles", value: dashboard?.totalArticles, icon: FileText, color: "text-blue-600 bg-blue-50" },
              { label: "Users", value: dashboard?.totalUsers, icon: Users, color: "text-green-600 bg-green-50" },
              { label: "Active Advertisements", value: dashboard?.activeAdvertisements, icon: Megaphone, color: "text-amber-600 bg-amber-50" },
              { label: "Categories", value: dashboard?.categories, icon: Tag, color: "text-purple-600 bg-purple-50" },
            ].map(({ label, value, icon: Icon, color }) => (
              <article key={label} className="flex items-center gap-4 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                <span className={`rounded-lg p-3 ${color}`}><Icon size={24} /></span>
                <div><p className="text-sm font-medium text-gray-500">{label}</p><p className="text-2xl font-bold text-gray-900">{value ?? "—"}</p></div>
              </article>
            ))}
          </section>

          <section aria-labelledby="quick-actions" className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 id="quick-actions" className="text-lg font-bold text-gray-900">Quick actions</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {quickActions.map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} className="flex items-center justify-between rounded-lg border border-gray-200 px-4 py-4 text-sm font-semibold text-gray-800 transition hover:border-red-300 hover:text-red-700">
                  <span className="flex items-center gap-3"><Icon size={19} /><span>{label}</span></span><Plus size={18} />
                </Link>
              ))}
            </div>
            <nav aria-label="Admin management" className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-gray-100 pt-4 text-sm font-semibold text-red-700">
              <Link href="/admin/articles" className="hover:underline">Manage articles</Link>
              <Link href="/admin/advertisements" className="hover:underline">Manage advertisements</Link>
              <Link href="/admin/users" className="hover:underline">Manage users</Link>
            </nav>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="recent-articles" className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 id="recent-articles" className="text-lg font-bold text-gray-900">Recently updated articles</h2>
                <Link href="/admin/articles" aria-label="View all articles" className="text-red-700 hover:text-red-900"><ArrowRight size={20} /></Link>
              </div>
              <ul className="mt-4 divide-y divide-gray-100">
                {dashboard?.recentArticles.map((article) => (
                  <li key={article.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div><p className="font-semibold text-gray-900">{article.title}</p><p className="mt-1 text-xs text-gray-500">{article.category} · {article.status}</p></div>
                    <Link href={`/admin/articles/${article.id}`} className="text-xs font-semibold text-red-700 hover:underline">Edit</Link>
                  </li>
                ))}
                {dashboard && !dashboard.recentArticles.length && <li className="py-5 text-sm text-gray-500">No articles yet.</li>}
                {!dashboard && !error && <li className="py-5 text-sm text-gray-500">Loading articles…</li>}
              </ul>
            </section>

            <section aria-labelledby="recent-users" className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 id="recent-users" className="text-lg font-bold text-gray-900">Recently registered users</h2>
                <Link href="/admin/users" aria-label="View all users" className="text-red-700 hover:text-red-900"><ArrowRight size={20} /></Link>
              </div>
              <ul className="mt-4 divide-y divide-gray-100">
                {dashboard?.recentUsers.map((recentUser) => (
                  <li key={recentUser.id} className="py-3">
                    <p className="font-semibold text-gray-900">{recentUser.fullName || recentUser.username}</p>
                    <p className="mt-1 text-xs text-gray-500">{recentUser.email}{recentUser.createdAt ? ` · ${new Date(recentUser.createdAt).toLocaleDateString()}` : ""}</p>
                  </li>
                ))}
                {dashboard && !dashboard.recentUsers.length && <li className="py-5 text-sm text-gray-500">No users yet.</li>}
                {!dashboard && !error && <li className="py-5 text-sm text-gray-500">Loading users…</li>}
              </ul>
            </section>

            <section aria-labelledby="active-ads" className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <h2 id="active-ads" className="text-lg font-bold text-gray-900">Active advertisements</h2>
                <Link href="/admin/advertisements" className="text-sm font-semibold text-red-700 hover:underline">Manage advertisements</Link>
              </div>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dashboard?.activeAdvertisementList.map((advertisement) => (
                  <li key={advertisement.id} className="rounded-lg border border-gray-200 p-4">
                    <p className="font-semibold text-gray-900">{advertisement.title}</p>
                    <p className="mt-1 text-xs text-gray-500">{advertisement.placement}</p>
                  </li>
                ))}
                {dashboard && !dashboard.activeAdvertisementList.length && <li className="text-sm text-gray-500">No advertisements are currently running.</li>}
                {!dashboard && !error && <li className="text-sm text-gray-500">Loading advertisements…</li>}
              </ul>
            </section>
          </div>
        </div>
      </main>
    </ProtectedRoute>
  );
}
