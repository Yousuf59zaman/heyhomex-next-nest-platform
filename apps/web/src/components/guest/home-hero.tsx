"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function HomeHero() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [videoLoaded, setVideoLoaded] = useState(false);

  const search = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  };

  return (
    <main className="relative min-h-[calc(100dvh-3.5rem)] overflow-hidden bg-[#121a22]">
      <div
        className={`absolute inset-0 bg-cover bg-center transition-opacity duration-700 ${videoLoaded ? "opacity-0" : "opacity-100"}`}
        style={{ backgroundImage: "url(/images/home/background.png)" }}
      />
      <video
        className="absolute inset-0 size-full object-cover"
        src="/video/HomeVideo.mp4"
        autoPlay
        muted
        loop
        playsInline
        onLoadedData={() => setVideoLoaded(true)}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent" />

      <section className="relative z-10 flex min-h-[calc(100dvh-3.5rem)] items-center px-5 py-16 sm:px-8 lg:items-end lg:px-12 lg:pb-28">
        <div className="mx-auto w-full max-w-4xl text-center lg:mx-0 lg:text-left">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.28em] text-white/75">
            Hawai&apos;i real estate, made personal
          </p>
          <h1 className="text-4xl font-bold tracking-wide text-white sm:text-5xl lg:text-[2.7rem]">
            Home Starts Here
          </h1>
          <div className="mx-auto my-4 h-px max-w-xl bg-white/35 lg:mx-0" />
          <p className="mx-auto mb-8 max-w-lg text-sm leading-6 text-white sm:text-base lg:mx-0">
            Where your next chapter begins — Kama&apos;aina, Military, or Investor, your path starts with purpose
          </p>

          <form onSubmit={search} className="mx-auto flex max-w-xl flex-col gap-3 sm:flex-row sm:items-center sm:gap-6 sm:rounded-xl sm:bg-white sm:p-2.5 sm:pl-4 lg:mx-0">
            <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-white px-4 py-3.5 sm:p-0" aria-label="Search location">
              <Search className="size-5 shrink-0 text-[#566573]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Enter an address, neighborhood, city or zip code"
                className="min-w-0 flex-1 bg-transparent text-sm text-[#121a22] outline-none placeholder:text-[#6d7b89]"
              />
            </label>
            <span className="hidden h-6 w-px bg-[#cfdae4] sm:block" />
            <button type="submit" className="lets-begin-button rounded-xl bg-[#18222c] px-6 py-3.5 text-sm font-semibold text-white">
              Let&apos;s Begin
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
