"use client";

import { Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const requestSession = async (path: string, body: object) => {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as {
        message?: string;
        data?: { redirect: string };
      };
      if (!response.ok || !payload.data) {
        throw new Error(payload.message ?? "Admin access is unavailable.");
      }
      router.push(payload.data.redirect);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign in failed.");
      setLoading(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void requestSession("/api/auth/login", {
      email: email.trim(),
      password,
    });
  };

  return (
    <main className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-gradient-to-br from-[#5366d9] via-[#8a55cf] to-[#e55c9c] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#171f2a] text-white">
            <ShieldCheck className="size-7" />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.24em] text-[#7b61ff]">
            HeyHomex
          </p>
          <h1 className="mt-2 text-3xl font-bold text-[#202832]">
            Admin Portal
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#6d7984]">
            Sign in with an assigned administrator account or enter the seeded
            reviewer workspace.
          </p>
        </div>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-sm font-semibold text-[#37424c]">
            Email
            <div className="relative mt-2">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#87939e]" />
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="filter-control pl-9"
                placeholder="admin@example.com"
              />
            </div>
          </label>
          <label className="block text-sm font-semibold text-[#37424c]">
            Password
            <div className="relative mt-2">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#87939e]" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="filter-control px-9"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute inset-y-0 right-0 grid w-10 place-items-center text-[#71808c]"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </label>
          {message ? (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
            >
              {message}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-[#6752df] to-[#8f5de4] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-[#95a0aa]">
          <span className="h-px flex-1 bg-[#e5e9ed]" />
          Reviewer demo
          <span className="h-px flex-1 bg-[#e5e9ed]" />
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() =>
            void requestSession("/api/auth/reviewer", { role: "ADMIN" })
          }
          className="w-full rounded-xl border border-[#dce3e9] px-5 py-3 text-sm font-bold text-[#303b45] disabled:opacity-50"
        >
          Open seeded Admin workspace
        </button>
      </section>
    </main>
  );
}
