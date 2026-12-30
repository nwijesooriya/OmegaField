"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { categories } from "@/lib/categories";
import { getNewsCategories } from "@/lib/api";
import { cn } from "@/lib/utils";

export function Navbar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [availableCategories, setAvailableCategories] = useState(categories);

  useEffect(() => {
    let active = true;
    getNewsCategories().then((items) => {
      if (active && items.length) setAvailableCategories(items);
    }).catch((error) => {
      console.error("Unable to load navigation categories", error);
    });
    return () => { active = false; };
  }, []);

  return (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1 xl:flex-row xl:items-center">
      {[{ name: "Home", slug: "", description: "" }, ...availableCategories].map((item) => {
        const href = "/" + item.slug;
        const active = pathname === href;
        return <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
          className={cn("whitespace-nowrap rounded-md px-3 py-2.5 text-sm font-semibold transition-colors", active ? "bg-red-50 text-red-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950")}>{item.name}</Link>;
      })}
    </nav>
  );
}
