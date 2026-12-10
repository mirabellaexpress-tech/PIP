
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import API_BASE_URL from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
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
        throw new Error(data.detail || "Registration failed.");
      }

      setSuccess("Account created successfully! Redirecting to login...");

      setTimeout(() => {
        router.push("/");
      }, 2000);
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
              Secure Workspace Registration
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Public Intelligence Platform
          </h1>

          <p className="mt-3 text-sm text-slate-400">
            Create your intelligence workspace account.
          </p>
        </header>

        <section className="overflow-hidden rounded-xl border border-[#26384b] bg-[#172638] shadow-2xl shadow-black/20">
          <div className="border-b border-[#26384b] bg-[#1a2b3e] px-6 py-5 sm:px-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-400">
              New Account
            </p>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Create account
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Register to access your intelligence workspace.
            </p>
          </div>

          <div className="p-6 sm:p-8">
            <form onSubmit={handleRegister} className="space-y-5">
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
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 12 characters"
                  className="pip-input"
                />

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Use at least 12 characters. Choose a unique password that
                  you do not use on other websites.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm leading-6 text-red-300"
                >
                  {error}
                </div>
              )}

              {success && (
                <div
                  role="status"
                  className="rounded-lg border border-emerald-900 bg-emerald-950/40 p-3 text-sm leading-6 text-emerald-300"
                >
                  {success}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="pip-button-primary w-full py-3"
              >
                {loading ? "Creating account..." : "Create account"}
              </button>
            </form>

            <div className="mt-7 border-t border-[#26384b] pt-6 text-center">
              <p className="text-sm text-slate-400">
                Already have an account?{" "}
                <Link
                  href="/"
                  className="font-semibold text-cyan-400 transition hover:text-cyan-300"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </section>

        <footer className="mt-6 text-center">
          <p className="text-xs text-slate-500">
            Public Intelligence Platform · Local Development
          </p>
          <p className="mt-2 text-[10px] uppercase tracking-wider text-slate-600">
            Account registration
          </p>
        </footer>
      </div>
    </main>
  );
}
