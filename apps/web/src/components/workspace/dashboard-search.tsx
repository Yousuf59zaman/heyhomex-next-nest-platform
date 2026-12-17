"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function DashboardSearch({ basePath }: { basePath: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    router.push(query.trim() ? `${basePath}/search?q=${encodeURIComponent(query.trim())}` : `${basePath}/search`);
  };

  return (
    <form onSubmit={submit} className="flex w-full items-center gap-3 rounded-2xl border border-[#dfe5ea] bg-white p-2 pl-4 shadow-sm">
      <Search className="size-5 shrink-0 text-[#778592]" />
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by address, neighborhood, city or zip" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#8b97a2]" />
      <button type="submit" className="rounded-xl bg-[#18222c] px-5 py-3 text-sm font-bold text-white hover:bg-[#263544]">Search</button>
    </form>
  );
}
