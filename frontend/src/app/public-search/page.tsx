
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import API_BASE_URL from "@/lib/api";
import AppShell from "@/components/AppShell";

type SearchResult = {
  title: string;
  url: string;
  snippet: string;
  verification_status: string;
  source_classification: string;
  original_rank: number;
  credibility_rank: number;
  credibility_score: number;
  published_date: string | null;
  freshness_status: string;
};

type SearchResponse = {
  query: string;
  total_results: number;
  results: SearchResult[];
};

function getSourceLabel(classification: string) {
  switch (classification) {
    case "official_domain":
      return {
        label: "Official Domain",
        style: "border-blue-800 bg-blue-950/40 text-blue-300",
      };
    case "reputable_domain":
      return {
        label: "Reputable Domain",
        style: "border-green-800 bg-green-950/40 text-green-300",
      };
    case "unverified":
      return {
        label: "Unverified",
        style: "border-amber-800 bg-amber-950/40 text-amber-300",
      };
    default:
      return {
        label: "Unknown Source",
        style: "border-slate-700 bg-slate-800 text-slate-300",
      };
  }
}

function getScoreStyle(score: number) {
  if (score >= 90) {
    return "border-blue-800 bg-blue-950/40 text-blue-300";
  }
  if (score >= 75) {
    return "border-green-800 bg-green-950/40 text-green-300";
  }
  if (score >= 40) {
    return "border-amber-800 bg-amber-950/40 text-amber-300";
  }
  return "border-slate-700 bg-slate-800 text-slate-300";
}

function getFreshnessLabel(status: string) {
  switch (status) {
    case "recent":
      return {
        label: "Recent",
        style: "border-green-800 bg-green-950/40 text-green-300",
      };
    case "older":
      return {
        label: "Older",
        style: "border-amber-800 bg-amber-950/40 text-amber-300",
      };
    case "outdated":
      return {
        label: "Outdated",
        style: "border-red-800 bg-red-950/40 text-red-300",
      };
    default:
      return {
        label: "Date Unknown",
        style: "border-slate-700 bg-slate-800 text-slate-300",
      };
  }
}

export default function PublicSearchPage() {
  const router = useRouter();

  const [searchType, setSearchType] = useState("name");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const token = sessionStorage.getItem("pip_access_token");

    if (!token) {
      router.replace("/");
      return;
    }

    setLoading(true);
    setError("");
    setResults([]);
    setSearched(false);

    try {
      const response = await fetch(`${API_BASE_URL}/search/web`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: query.trim(),
          max_results: 10,
        }),
      });

      if (response.status === 401) {
        sessionStorage.removeItem("pip_access_token");
        router.replace("/");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to complete public search.");
      }

      const searchData: SearchResponse = data;
      setResults(searchData.results);
      setSearched(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the search server."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell title="Public Search">
      <main className="pip-grid-background min-h-screen px-4 py-7 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                Intelligence Collection
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Public Search
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                Search publicly accessible information and collect source
                material for further research and independent verification.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-green-800/70 bg-green-950/30 px-3 py-2 text-xs font-medium text-green-300">
              <span className="h-2 w-2 rounded-full bg-green-400" />
              Authorized Research
            </div>
          </header>

          <section className="pip-panel overflow-hidden">
            <div className="border-b border-[var(--pip-border)] px-5 py-4 sm:px-7">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-800/60 bg-cyan-950/40 text-cyan-300">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-5 w-5"
                  >
                    <circle cx="10.8" cy="10.8" r="6.8" />
                    <path d="m16 16 4.5 4.5" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Search Public Web
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Publicly accessible websites and pages
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-7">
              <form onSubmit={handleSearch} className="space-y-6">
                <div>
                  <label className="mb-3 block text-sm font-medium text-slate-200">
                    Search Category
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { value: "name", label: "Person or Organization" },
                      { value: "username", label: "Public Username" },
                      { value: "url", label: "Public Profile URL" },
                      { value: "website", label: "Public Website" },
                    ].map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setSearchType(item.value)}
                        aria-pressed={searchType === item.value}
                        className={`min-h-14 rounded-lg border px-4 py-3 text-left text-sm transition ${
                          searchType === item.value
                            ? "border-cyan-500 bg-cyan-950/40 text-cyan-200"
                            : "border-[var(--pip-border)] bg-[#111d2b] text-slate-300 hover:border-slate-500 hover:bg-[#1b2b3c]"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              searchType === item.value
                                ? "bg-cyan-400"
                                : "bg-slate-600"
                            }`}
                          />
                          {item.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="search-query"
                    className="mb-2 block text-sm font-medium text-slate-200"
                  >
                    Search Query
                  </label>
                  <input
                    id="search-query"
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Enter a name, username, or public URL"
                    className="pip-input min-h-12"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    Enter between 2 and 200 characters.
                  </p>
                </div>

                <div className="rounded-lg border border-amber-800/60 bg-amber-950/20 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                    <span aria-hidden="true">!</span>
                    Responsible Research Notice
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-400">
                    Use lawful, publicly accessible information for authorized
                    purposes. This tool does not identify unknown people from
                    photographs, retrieve national ID records, or match private
                    phone numbers to accounts.
                  </p>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-800/60 bg-red-950/30 p-3 text-sm text-red-300"
                  >
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    Search results are preliminary research leads.
                  </p>
                  <button
                    type="submit"
                    disabled={loading}
                    className="pip-button-primary min-w-44"
                  >
                    {loading ? "Searching public web..." : "Start Research"}
                  </button>
                </div>
              </form>
            </div>
          </section>

          {loading && (
            <div
              role="status"
              className="pip-panel flex items-center justify-center gap-3 p-6 text-sm text-slate-300"
            >
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
              Searching public sources. Please wait...
            </div>
          )}

          {searched && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-400">
                    Collection Output
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-white">
                    Search Results
                  </h2>
                </div>
                <span className="rounded-lg border border-[var(--pip-border)] bg-[#152334] px-3 py-2 text-xs text-slate-300">
                  {results.length} results found
                </span>
              </div>

              {results.length === 0 ? (
                <div className="pip-panel p-6 text-sm text-slate-400">
                  No results found for this query.
                </div>
              ) : (
                <div className="space-y-4">
                  {results.map((result, index) => {
                    const source = getSourceLabel(result.source_classification);
                    const freshness = getFreshnessLabel(result.freshness_status);

                    return (
                      <article
                        key={`${result.url}-${index}`}
                        className="pip-panel pip-panel-hover p-5 sm:p-6"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-xs font-medium text-slate-500">
                            RESULT {String(index + 1).padStart(2, "0")}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            <span
                              className={`rounded-full border px-3 py-1 text-xs ${source.style}`}
                            >
                              {source.label}
                            </span>
                            <span className="rounded-full border border-amber-800 bg-amber-950/30 px-3 py-1 text-xs text-amber-300">
                              Not Independently Verified
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <span
                            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${getScoreStyle(result.credibility_score)}`}
                          >
                            Credibility Score: {result.credibility_score}/100
                          </span>
                          <span className="rounded-lg border border-[var(--pip-border)] bg-[#111d2b] px-3 py-2 text-xs text-slate-400">
                            Original Rank: {result.original_rank}
                          </span>
                          <span className="rounded-lg border border-[var(--pip-border)] bg-[#111d2b] px-3 py-2 text-xs text-slate-400">
                            Priority Rank: {result.credibility_rank}
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-3 py-1 text-xs ${freshness.style}`}
                          >
                            Freshness: {freshness.label}
                          </span>
                          {result.published_date && (
                            <span className="text-xs text-slate-400">
                              Published: {result.published_date}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-4 break-words text-lg font-semibold text-cyan-300">
                          {result.title}
                        </h3>
                        <p className="mt-2 break-all text-xs text-green-300">
                          {result.url}
                        </p>
                        <p className="mt-3 text-sm leading-6 text-slate-400">
                          {result.snippet || "No description available."}
                        </p>

                        <a
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200"
                        >
                          Open Original Source
                          <span aria-hidden="true">↗</span>
                        </a>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <footer className="border-t border-[var(--pip-border)] pt-5 text-center text-xs leading-5 text-slate-500">
            Public search results are not automatically verified facts.
            Domain classifications, credibility scores, and freshness
            assessments are preliminary indicators and require independent
            review.
          </footer>
        </div>
      </main>
    </AppShell>
  );
}
