
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import API_BASE_URL from "@/lib/api";
import AppShell from "@/components/AppShell";

type HistoryItem = {
  analysis_id: number;
  evidence_ids: number[];
  model_name: string;
  created_at: string;
};

type HistoryResponse = {
  total: number;
  limit: number;
  offset: number;
  items: HistoryItem[];
};

type ResearchFinding = {
  finding: string;
  evidence_ids: number[];
  caveat: string;
};

type Analysis = {
  executive_summary: string;
  key_findings: ResearchFinding[];
  research_limitations: string[];
};

type Source = {
  id: number;
  title: string;
  url: string;
  verification_status: string;
  source_classification: string;
  freshness_status: string;
};

type AnalysisDetail = {
  analysis_id: number;
  evidence_ids: number[];
  analysis: Analysis;
  sources: Source[];
  notice: string;
  model_name: string;
  created_at: string;
};

export default function AIResearchHistoryPage() {
  const router = useRouter();

  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedAnalysis, setSelectedAnalysis] =
    useState<AnalysisDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    const token = sessionStorage.getItem("pip_access_token");

    if (!token) {
      setLoading(false);
      router.replace("/");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/ai/research/history?limit=20&offset=0`,
        {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 401) {
        sessionStorage.removeItem("pip_access_token");
        setLoading(false);
        router.replace("/");
        return;
      }

      if (!response.ok) {
        throw new Error(
          `AI research history could not be loaded. Status: ${response.status}`
        );
      }

      const data: HistoryResponse = await response.json();

      if (!Array.isArray(data.items)) {
        throw new Error("Invalid history response received from server.");
      }

      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load AI research history."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadHistory();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [loadHistory]);

  async function viewAnalysis(analysisId: number) {
    const token = sessionStorage.getItem("pip_access_token");

    if (!token) {
      router.replace("/");
      return;
    }

    setDetailLoading(true);
    setError("");
    setSelectedAnalysis(null);

    try {
      const response = await fetch(
        `${API_BASE_URL}/ai/research/history/${analysisId}`,
        {
          method: "GET",
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.status === 401) {
        sessionStorage.removeItem("pip_access_token");
        router.replace("/");
        return;
      }

      if (response.status === 404) {
        throw new Error("Analysis not found or access denied.");
      }

      if (!response.ok) {
        throw new Error(
          `Analysis details could not be loaded. Status: ${response.status}`
        );
      }

      const data: AnalysisDetail = await response.json();
      setSelectedAnalysis(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load analysis details."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  function formatDate(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleString();
  }

  return (
    <AppShell title="AI Research History">
      <main className="pip-grid-background min-h-screen px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6">

          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--pip-cyan)]">
                Intelligence / AI Research
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--pip-text)]">
                Analysis History
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--pip-muted)]">
                Review previously generated research analyses, supporting
                evidence and source references.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => router.push("/ai-research")}
                className="pip-button-secondary text-sm"
              >
                New AI Research
              </button>
              <button
                onClick={() => void loadHistory()}
                disabled={loading}
                className="pip-button-primary text-sm"
              >
                {loading ? "Refreshing..." : "Refresh History"}
              </button>
            </div>
          </header>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="pip-panel p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pip-muted)]">
                Saved Analyses
              </p>
              <p className="mt-3 text-3xl font-bold tabular-nums text-[var(--pip-text)]">
                {total}
              </p>
              <p className="mt-2 text-xs text-[var(--pip-muted)]">
                Total available records
              </p>
            </div>

            <div className="pip-panel p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pip-muted)]">
                Displayed Records
              </p>
              <p className="mt-3 text-3xl font-bold tabular-nums text-[var(--pip-text)]">
                {items.length}
              </p>
              <p className="mt-2 text-xs text-[var(--pip-muted)]">
                Latest history entries
              </p>
            </div>

            <div className="pip-panel p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pip-muted)]">
                Record Status
              </p>
              <p className="mt-3 text-xl font-bold text-[var(--pip-green)]">
                {loading ? "Loading" : error ? "Attention" : "Available"}
              </p>
              <p className="mt-2 text-xs text-[var(--pip-muted)]">
                History service response
              </p>
            </div>
          </section>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--pip-red)]/40 bg-red-950/30 p-4 text-sm text-red-200"
            >
              {error}
            </div>
          )}

          <section className="pip-panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pip-border)] p-5">
              <div>
                <h2 className="text-lg font-bold text-[var(--pip-text)]">
                  Saved Analysis Records
                </h2>
                <p className="mt-1 text-xs text-[var(--pip-muted)]">
                  Select a record to inspect its complete analysis.
                </p>
              </div>
              <span className="rounded-full border border-[var(--pip-border)] px-3 py-1 text-xs text-[var(--pip-muted)]">
                Latest 20 records
              </span>
            </div>

            {loading ? (
              <div className="p-8 text-center text-sm text-[var(--pip-muted)]">
                Loading saved analyses...
              </div>
            ) : items.length === 0 ? (
              <div className="p-10 text-center">
                <p className="font-semibold text-[var(--pip-text)]">
                  No saved analyses found
                </p>
                <p className="mt-2 text-sm text-[var(--pip-muted)]">
                  Generate an AI research analysis to create your first history record.
                </p>
                <button
                  onClick={() => router.push("/ai-research")}
                  className="pip-button-primary mt-5 text-sm"
                >
                  Open AI Research
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--pip-border)]">
                {items.map((item) => (
                  <article
                    key={item.analysis_id}
                    className="pip-panel-hover flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-bold text-[var(--pip-text)]">
                          Analysis #{item.analysis_id}
                        </h3>
                        <span className="rounded-full border border-[var(--pip-green)]/30 bg-[var(--pip-green)]/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--pip-green)]">
                          Saved
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--pip-muted)]">
                        <span>Created: {formatDate(item.created_at)}</span>
                        <span>Model: {item.model_name}</span>
                        <span>
                          Evidence count: {item.evidence_ids.length}
                        </span>
                      </div>

                      <p className="mt-3 break-words text-xs text-[var(--pip-muted)]">
                        Evidence IDs:{" "}
                        {item.evidence_ids.length
                          ? item.evidence_ids.join(", ")
                          : "None"}
                      </p>
                    </div>

                    <button
                      onClick={() => void viewAnalysis(item.analysis_id)}
                      disabled={detailLoading}
                      className="pip-button-primary shrink-0 text-sm"
                    >
                      View Analysis
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          {detailLoading && (
            <div className="pip-panel p-6 text-center text-sm text-[var(--pip-cyan)]">
              Loading analysis details...
            </div>
          )}

          {selectedAnalysis && (
            <section className="space-y-5" aria-live="polite">
              <div className="pip-panel border-l-4 border-l-[var(--pip-cyan)] p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--pip-cyan)]">
                      Analysis Record
                    </p>
                    <h2 className="mt-2 text-2xl font-bold text-[var(--pip-text)]">
                      Analysis #{selectedAnalysis.analysis_id}
                    </h2>
                    <p className="mt-2 text-xs text-[var(--pip-muted)]">
                      Created: {formatDate(selectedAnalysis.created_at)}
                    </p>
                    <p className="mt-1 text-xs text-[var(--pip-muted)]">
                      Model: {selectedAnalysis.model_name}
                    </p>
                  </div>

                  <button
                    onClick={() => setSelectedAnalysis(null)}
                    className="pip-button-secondary text-sm"
                  >
                    Close Details
                  </button>
                </div>

                <div className="mt-6 border-t border-[var(--pip-border)] pt-5">
                  <h3 className="text-lg font-bold text-[var(--pip-text)]">
                    Executive Summary
                  </h3>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[var(--pip-muted)]">
                    {selectedAnalysis.analysis.executive_summary}
                  </p>
                </div>
              </div>

              <div className="pip-panel p-5 sm:p-6">
                <h2 className="text-lg font-bold text-[var(--pip-text)]">
                  Key Findings
                </h2>

                {selectedAnalysis.analysis.key_findings.length === 0 ? (
                  <p className="mt-4 text-sm text-[var(--pip-muted)]">
                    No key findings available.
                  </p>
                ) : (
                  <div className="mt-5 space-y-4">
                    {selectedAnalysis.analysis.key_findings.map(
                      (finding, index) => (
                        <article
                          key={index}
                          className="rounded-xl border border-[var(--pip-border)] bg-[#111d2b] p-5"
                        >
                          <h3 className="font-semibold text-[var(--pip-cyan)]">
                            Finding {index + 1}
                          </h3>

                          <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[var(--pip-text)]">
                            {finding.finding}
                          </p>

                          <p className="mt-4 text-[10px] font-bold uppercase tracking-wider text-[var(--pip-muted)]">
                            Supporting Evidence IDs
                          </p>

                          <div className="mt-2 flex flex-wrap gap-2">
                            {finding.evidence_ids.map((id) => (
                              <span
                                key={id}
                                className="rounded-md border border-[var(--pip-cyan)]/30 bg-[var(--pip-cyan)]/10 px-3 py-1 text-xs text-[var(--pip-cyan)]"
                              >
                                Evidence #{id}
                              </span>
                            ))}
                          </div>

                          {finding.caveat?.trim() && (
                            <div className="mt-4 rounded-lg border border-[var(--pip-amber)]/30 bg-[var(--pip-amber)]/5 p-4">
                              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--pip-amber)]">
                                Evidence Caveat
                              </h4>
                              <p className="mt-2 text-sm leading-6 text-[var(--pip-text)]">
                                {finding.caveat}
                              </p>
                            </div>
                          )}
                        </article>
                      )
                    )}
                  </div>
                )}
              </div>

              <div className="pip-panel p-5 sm:p-6">
                <h2 className="text-lg font-bold text-[var(--pip-text)]">
                  Research Limitations
                </h2>

                {selectedAnalysis.analysis.research_limitations.length === 0 ? (
                  <p className="mt-3 text-sm text-[var(--pip-muted)]">
                    No limitations were reported.
                  </p>
                ) : (
                  <ul className="mt-4 list-disc space-y-2 pl-6 text-sm leading-6 text-[var(--pip-muted)]">
                    {selectedAnalysis.analysis.research_limitations.map(
                      (limitation, index) => (
                        <li key={index}>{limitation}</li>
                      )
                    )}
                  </ul>
                )}
              </div>

              <div className="pip-panel p-5 sm:p-6">
                <h2 className="text-lg font-bold text-[var(--pip-text)]">
                  Source References
                </h2>

                {selectedAnalysis.sources.length === 0 ? (
                  <p className="mt-3 text-sm text-[var(--pip-muted)]">
                    No source references available.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {selectedAnalysis.sources.map((source) => (
                      <article
                        key={source.id}
                        className="rounded-xl border border-[var(--pip-border)] bg-[#111d2b] p-4"
                      >
                        <p className="text-xs font-bold text-[var(--pip-cyan)]">
                          Evidence #{source.id}
                        </p>

                        <p className="mt-2 break-words font-semibold text-[var(--pip-text)]">
                          {source.title}
                        </p>

                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 block break-all text-xs text-[var(--pip-cyan)] underline"
                        >
                          Open Original Source
                        </a>

                        <div className="mt-4 flex flex-wrap gap-2 text-[10px]">
                          <span className="rounded-md border border-[var(--pip-border)] px-2 py-1 text-[var(--pip-muted)]">
                            Verification: {source.verification_status}
                          </span>
                          <span className="rounded-md border border-[var(--pip-border)] px-2 py-1 text-[var(--pip-muted)]">
                            Classification: {source.source_classification}
                          </span>
                          <span className="rounded-md border border-[var(--pip-border)] px-2 py-1 text-[var(--pip-muted)]">
                            Freshness: {source.freshness_status}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--pip-amber)]/40 bg-[var(--pip-amber)]/5 p-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--pip-amber)]">
                  Research Notice
                </h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--pip-text)]">
                  {selectedAnalysis.notice}
                </p>
                <p className="mt-3 border-t border-[var(--pip-amber)]/20 pt-3 text-xs leading-5 text-[var(--pip-muted)]">
                  AI-generated findings are not independently verified facts.
                  Human review is required before relying on them.
                </p>
              </div>
            </section>
          )}
        </div>
      </main>
    </AppShell>
  );
}
