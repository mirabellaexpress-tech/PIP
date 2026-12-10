
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const navigation = [
  { label: "Overview", href: "/dashboard" },
  { label: "Public Search", href: "/public-search" },
  { label: "Evidence History", href: "/evidence-history" },
  { label: "AI Research", href: "/ai-research" },
  { label: "Analysis History", href: "/ai-research/history" },
  { label: "Investigations", href: "/investigations" },
  { label: "Reports", href: "/reports" },
];

export default function AppShell({
  children,
  title,
}: {
  children: React.ReactNode;
  title: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  function handleSignOut() {
    sessionStorage.removeItem("pip_access_token");
    router.replace("/");
  }

  return (
    <div className="min-h-screen bg-[#101722] text-[#e6edf5] md:flex">
      <aside className="w-full border-b border-[#26384b] bg-[#151d2a] p-4 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
        <Link href="/dashboard" className="block">
          <div className="text-lg font-bold tracking-wide text-white">
            PIP <span className="text-[#42a5c8]">/</span> INTELLIGENCE
          </div>
          <p className="mt-1 text-xs tracking-widest text-[#94a6ba]">
            PUBLIC INTELLIGENCE PLATFORM
          </p>
        </Link>

        <div className="mt-7 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#73869b]">
          Workspace
        </div>

        <nav className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-1">
          {navigation.map((item) => {
            const active =
              pathname === item.href ||
              (item.href === "/ai-research" &&
                pathname === "/ai-research");

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg border px-3 py-2.5 text-sm transition ${
                  active
                    ? "border-[#42a5c8]/50 bg-[#1d3044] text-white"
                    : "border-transparent text-[#94a6ba] hover:border-[#26384b] hover:bg-[#172638] hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-7 hidden rounded-lg border border-[#26384b] bg-[#111d2b] p-3 md:block">
          <div className="text-xs font-semibold text-[#e6edf5]">
            SYSTEM STATUS
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-[#39b982]">
            <span className="h-2 w-2 rounded-full bg-[#39b982]" />
            Interface online
          </div>
          <p className="mt-2 text-[11px] leading-5 text-[#73869b]">
            Source information requires independent verification.
          </p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex min-h-16 items-center justify-between gap-3 border-b border-[#26384b] bg-[#151d2a] px-4 py-3 md:px-7">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#73869b]">
              PIP / Workspace
            </div>
            <h1 className="mt-1 text-lg font-semibold text-white">{title}</h1>
          </div>

          <button
            onClick={handleSignOut}
            className="rounded-lg border border-[#26384b] bg-[#1a293a] px-3 py-2 text-xs font-medium text-[#e6edf5] hover:bg-[#26394e]"
          >
            Sign out
          </button>
        </header>

        <main className="pip-grid-background min-h-[calc(100vh-64px)] p-4 md:p-7">
          <div className="mx-auto w-full max-w-[1500px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
