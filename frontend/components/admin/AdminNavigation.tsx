"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, LayoutDashboard, FileText, Megaphone, Tag, Users } from "lucide-react";
import { prefetchAdminSection } from "../../services/admin-prefetch";

const sections = [
  { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/articles", label: "Articles", icon: FileText },
  { href: "/admin/advertisements", label: "Advertisements", icon: Megaphone },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/categories", label: "Categories", icon: Tag },
];

export function AdminNavigation() {
  const pathname = usePathname();
  const prefetch = (href: string) => {
    void prefetchAdminSection(href).catch((error) => {
      console.error(`Unable to prefetch admin section ${href}`, error);
    });
  };
  return (
    <nav aria-label="Admin sections" className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-red-700">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to home
        </Link>
        <div className="flex min-w-0 gap-2 overflow-x-auto">
          {sections.map(({ href, label, icon: Icon }) => {
            const selected = pathname === href || (href !== "/admin/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                onMouseEnter={() => prefetch(href)}
                onFocus={() => prefetch(href)}
                aria-current={selected ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition ${selected ? "bg-red-50 text-red-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
