
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import API_BASE_URL from "@/lib/api";

export default function Home() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Login failed.");
      }

      if (
        typeof data.access_token !== "string" ||
        data.token_type !== "bearer"
      ) {
        throw new Error("Invalid authentication response.");
      }

      sessionStorage.setItem("pip_access_token", data.access_token);

      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the server."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="pip-grid-background flex min-h-screen items-center justify-center bg-[#101722] px-4 py-10 text-[#e6edf5] sm:px-6">
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/30 bg-[#172638] shadow-lg shadow-cyan-950/20">
            <span className="text-3xl font-black text-cyan-300">P</span>
          </div>

          <div className="mb-3 flex items-center justify-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-400">
              Intelligence Workspace
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Public Intelligence Platform
          </h1>

          <p className="mt-3 text-sm text-slate-400">
            Secure access to your intelligence workspace.
          </p>
        </header>

        <section className="overflow-hidden rounded-xl border border-[#26384b] bg-[#172638] shadow-2xl shadow-black/20">
          <div className="border-b border-[#26384b] bg-[#1a2b3e] px-6 py-5 sm:px-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-400">
              Authorized Access
            </p>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Welcome back
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Sign in to continue to your dashboard.
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Email address
                </label>

                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="pip-input"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Password
                </label>

                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="pip-input"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm leading-6 text-red-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="pip-button-primary w-full py-3"
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>

            <div className="mt-7 border-t border-[#26384b] pt-6 text-center">
              <p className="text-sm text-slate-400">
                Don&apos;t have an account?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-cyan-400 transition hover:text-cyan-300"
                >
                  Create account
                </Link>
              </p>
            </div>

            <div className="mt-6 rounded-lg border border-[#354b60] bg-[#101c2a] p-3">
              <p className="text-center text-xs leading-5 text-slate-400">
                Authorized access only. Use public information responsibly.
              </p>
            </div>
          </div>
        </section>

        <footer className="mt-6 text-center">
          <p className="text-xs text-slate-500">
            Public Intelligence Platform · Local Development
          </p>
        </footer>
      </div>
    </main>
  );
}
