"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import API_BASE_URL from "@/lib/api";
import AppShell from "@/components/AppShell";

type UserProfile = {
  id: number;
  email: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

const workspaceCards = [
  {
    number: "01",
    title: "Public Search",
    description: "Search publicly available information and collect source records.",
    href: "/public-search",
    accent: "text-sky-400",
    iconBg: "bg-sky-400/10",
  },
  {
    number: "02",
    title: "Evidence History",
    description: "Review previously collected research evidence and source records.",
    href: "/evidence-history",
    accent: "text-cyan-400",
    iconBg: "bg-cyan-400/10",
  },
  {
    number: "03",
    title: "AI Research",
    description: "Generate structured AI-assisted analysis from saved evidence.",
    href: "/ai-research",
    accent: "text-amber-400",
    iconBg: "bg-amber-400/10",
  },
  {
    number: "04",
    title: "Analysis History",
    description: "Review previously saved AI research analyses.",
    href: "/ai-research/history",
    accent: "text-violet-400",
    iconBg: "bg-violet-400/10",
  },
  {
    number: "05",
    title: "Investigations",
    description: "Organize and review authorized research projects.",
    href: "/investigations",
    accent: "text-emerald-400",
    iconBg: "bg-emerald-400/10",
  },
  {
    number: "06",
    title: "Reports",
    description: "Review and prepare research reports.",
    href: "/reports",
    accent: "text-orange-400",
    iconBg: "bg-orange-400/10",
  },
];

export default function DashboardPage() {
  const router = useRouter();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = sessionStorage.getItem("pip_access_token");

    if (!token) {
      router.replace("/");
      return;
    }

    async function loadProfile() {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        if (response.status === 401) {
          sessionStorage.removeItem("pip_access_token");
          router.replace("/");
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to load your profile.");
        }

        const profile: UserProfile = await response.json();
        setUser(profile);
      } catch {
        setError("Could not connect to the authentication server.");
      } finally {
        setLoading(false);
      }
    }

    void loadProfile();
  }, [router]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101722] text-[#e6edf5]">
        <p className="text-sm text-[#94a6ba]">
          Loading secure dashboard...
        </p>
      </main>
    );
  }

  if (error || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101722] px-6 text-[#e6edf5]">
        <div className="max-w-md text-center">
          <p className="text-red-400">
            {error || "Unable to load profile."}
          </p>
          <button
            onClick={() => {
              sessionStorage.removeItem("pip_access_token");
              router.replace("/");
            }}
            className="pip-button-primary mt-5"
          >
            Return to login
          </button>
        </div>
      </main>
    );
  }

  return (
    <AppShell title="Dashboard">
      <section className="space-y-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#42a5c8]">
              Intelligence workspace
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-white md:text-3xl">
              Welcome back
            </h2>
            <p className="mt-2 text-sm text-[#94a6ba]">
              Your research workspace is ready.
            </p>
          </div>

          <div className="rounded-lg border border-[#26384b] bg-[#151d2a] px-4 py-3">
            <p className="text-[10px] uppercase tracking-widest text-[#73869b]">
              Signed in as
            </p>
            <p className="mt-1 break-all text-sm font-medium text-[#e6edf5]">
              {user.email}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="pip-panel p-5">
            <p className="text-xs uppercase tracking-wider text-[#94a6ba]">
              Account status
            </p>
            <div className="mt-4 flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  user.is_active ? "bg-[#39b982]" : "bg-[#e45b64]"
                }`}
              />
              <span
                className={`text-lg font-semibold ${
                  user.is_active ? "text-[#39b982]" : "text-[#e45b64]"
                }`}
              >
                {user.is_active ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#73869b]">
              Account status reported by the backend.
            </p>
          </div>

          <div className="pip-panel p-5">
            <p className="text-xs uppercase tracking-wider text-[#94a6ba]">
              User ID
            </p>
            <p className="mt-4 text-2xl font-semibold text-white">
              #{user.id}
            </p>
            <p className="mt-2 text-xs text-[#73869b]">
              Authenticated account identifier.
            </p>
          </div>

          <div className="pip-panel p-5 sm:col-span-2 xl:col-span-1">
            <p className="text-xs uppercase tracking-wider text-[#94a6ba]">
              Authentication
            </p>
            <p className="mt-4 text-lg font-semibold text-[#39b982]">
              Backend verified
            </p>
            <p className="mt-2 text-xs text-[#73869b]">
              Your profile was loaded from the authentication API.
            </p>
          </div>
        </div>

        <div>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-white">
                Research workspace
              </h3>
              <p className="mt-1 text-sm text-[#94a6ba]">
                Select a module to continue.
              </p>
            </div>
            <span className="text-xs text-[#73869b]">
              {workspaceCards.length} modules
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {workspaceCards.map((card) => (
              <button
                key={card.href}
                type="button"
                onClick={() => router.push(card.href)}
                className="pip-panel pip-panel-hover group p-5 text-left"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.iconBg} text-sm font-bold ${card.accent}`}
                  >
                    {card.number}
                  </span>
                  <span className="text-lg text-[#73869b] transition group-hover:translate-x-1 group-hover:text-[#42a5c8]">
                    →
                  </span>
                </div>

                <h4 className="mt-5 text-base font-semibold text-white">
                  {card.title}
                </h4>

                <p className="mt-2 min-h-12 text-sm leading-6 text-[#94a6ba]">
                  {card.description}
                </p>

                <p className={`mt-4 text-xs font-semibold ${card.accent}`}>
                  Open module →
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="pip-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-white">
                Research integrity notice
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#94a6ba]">
                Publicly collected information and AI-generated analysis
                require independent human review. A source classification
                or credibility score does not establish that its content is true.
              </p>
            </div>
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-300">
              Human review required
            </span>
          </div>
        </div>
      </section>
    </AppShell>
  );
}