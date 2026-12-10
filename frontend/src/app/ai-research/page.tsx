
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import API_BASE_URL from "@/lib/api";
import AppShell from "@/components/AppShell";

type EvidenceRecord = {
  id: number;
  query: string;
  title: string;
  url: string;
  snippet: string;
  verification_status: string;
  source_classification: string;
  freshness_status: string;
  credibility_score: number | null;
};

type EvidenceHistoryResponse = {
  total_records: number;
  results: EvidenceRecord[];
};

type ResearchFinding = {
  finding: string;
  evidence_ids: number[];
  caveat: string;
};

type AIAnalysis = {
  executive_summary: string;
  key_findings: ResearchFinding[];
  research_limitations: string[];
};

type SourceReference = {
  id: number;
  title: string;
  url: string;
  verification_status: string;
  source_classification: string;
  freshness_status: string;
};

type AIResearchResponse = {
  analysis: AIAnalysis;
  sources: SourceReference[];
  notice: string;
};

export default function AIResearchPage() {
  const router = useRouter();

  const [records, setRecords] = useState<EvidenceRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AIResearchResponse | null>(null);

  const loadEvidence = useCallback(async () => {
    const token = sessionStorage.getItem("pip_access_token");

    if (!token) {
      router.replace("/");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/evidence/history?limit=20&offset=0`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }
      );

      if (response.status === 401) {
        sessionStorage.removeItem("pip_access_token");
        router.replace("/");
        return;
      }

      if (!response.ok) {
        throw new Error("Evidence records could not be loaded.");
      }

      const data: EvidenceHistoryResponse = await response.json();
      setRecords(Array.isArray(data.results) ? data.results : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load evidence records."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadEvidence();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadEvidence]);

  function toggleEvidence(id: number) {
    setError("");
    setResult(null);

    setSelectedIds((previous) => {
      if (previous.includes(id)) {
        return previous.filter((item) => item !== id);
      }

      if (previous.length >= 10) {
        setError("You can select a maximum of 10 evidence records.");
        return previous;
      }

      return [...previous, id];
    });
  }

  async function analyzeEvidence() {
    const token = sessionStorage.getItem("pip_access_token");

    if (!token) {
      router.replace("/");
      return;
    }

    if (selectedIds.length === 0) {
      setError("Please select at least one evidence record.");
      return;
    }

    setAnalyzing(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch(`${API_BASE_URL}/ai/research/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ evidence_ids: selectedIds }),
      });

      if (response.status === 401) {
        sessionStorage.removeItem("pip_access_token");
        router.replace("/");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "AI analysis could not be completed.");
      }

      setResult(data as AIResearchResponse);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <AppShell title="AI Research Assistant">
      <div className="space-y-6">
        <section className="pip-panel p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#42a5c8]">
                Local AI analysis
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white">
                Research Assistant
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#94a6ba]">
                Select saved evidence records for structured AI-assisted
                analysis. The AI analyzes only the evidence you select.
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.push("/ai-research/history")}
              className="pip-button-secondary text-sm"
            >
              Analysis History →
            </button>
          </div>
        </section>

        <section className="pip-panel p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-white">
                Select Research Evidence
              </h3>
              <p className="mt-1 text-sm text-[#94a6ba]">
                Maximum 10 records per analysis.
              </p>
            </div>

            <span className="rounded-full border border-[#42a5c8]/30 bg-[#42a5c8]/10 px-3 py-1.5 text-xs font-semibold text-[#70c8e5]">
              Selected: {selectedIds.length} / 10
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
            >
              {error}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setResult(null);
                setError("");
              }}
              disabled={selectedIds.length === 0 || analyzing}
              className="pip-button-secondary text-sm"
            >
              Clear Selection
            </button>

            <button
              type="button"
              onClick={() => void loadEvidence()}
              disabled={loading || analyzing}
              className="pip-button-secondary text-sm"
            >
              Refresh Evidence
            </button>
          </div>

          {loading ? (
            <p className="mt-6 text-sm text-[#94a6ba]">
              Loading saved evidence...
            </p>
          ) : records.length === 0 ? (
            <div className="mt-6 rounded-lg border border-dashed border-[#354b60] p-6 text-center">
              <p className="text-sm text-[#94a6ba]">
                No saved evidence records found.
              </p>
              <button
                type="button"
                onClick={() => router.push("/public-search")}
                className="mt-4 text-sm font-semibold text-[#70c8e5]"
              >
                Go to Public Search →
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {records.map((record) => {
                const selected = selectedIds.includes(record.id);

                return (
                  <label
                    key={record.id}
                    className={`block cursor-pointer rounded-xl border p-4 transition ${
                      selected
                        ? "border-[#42a5c8] bg-[#42a5c8]/10"
                        : "border-[#26384b] bg-[#111d2b] hover:border-[#42617d]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={
                          analyzing ||
                          (!selected && selectedIds.length >= 10)
                        }
                        onChange={() => toggleEvidence(record.id)}
                        className="mt-1 h-4 w-4 accent-cyan-500"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#70c8e5]">
                            Evidence #{record.id}
                          </span>
                          <span className="rounded-full bg-[#26384b] px-2 py-1 text-[11px] text-[#c1cfdd]">
                            {record.verification_status}
                          </span>
                          <span className="rounded-full bg-[#26384b] px-2 py-1 text-[11px] text-[#c1cfdd]">
                            {record.source_classification}
                          </span>
                        </div>

                        <h4 className="mt-2 break-words text-sm font-semibold text-white">
                          {record.title}
                        </h4>

                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-[#94a6ba]">
                          {record.snippet}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#73869b]">
                          <span>Query: {record.query}</span>
                          <span>Freshness: {record.freshness_status}</span>
                          {record.credibility_score !== null && (
                            <span>
                              Score: {record.credibility_score}/100
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <div className="mt-6 border-t border-[#26384b] pt-5">
            <button
              type="button"
              onClick={() => void analyzeEvidence()}
              disabled={loading || analyzing || selectedIds.length === 0}
              className="pip-button-primary w-full sm:w-auto"
            >
              {analyzing ? (
                <span className="inline-flex items-center gap-3">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#07131e]/30 border-t-[#07131e]" />
                  AI is analyzing evidence...
                </span>
              ) : (
                "Analyze Selected Evidence"
              )}
            </button>
            <p className="mt-3 text-xs text-[#73869b]">
              Analysis may take several minutes depending on the local AI model.
            </p>
          </div>
        </section>

        {result && (
          <section className="space-y-5">
            <div className="pip-panel border-[#42a5c8]/40 p-5 md:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#42a5c8]">
                AI Research Results
              </p>
              <h3 className="mt-3 text-xl font-bold text-white">
                Executive Summary
              </h3>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#c1cfdd]">
                {result.analysis.executive_summary}
              </p>
            </div>

            <div className="pip-panel p-5 md:p-6">
              <h3 className="text-lg font-semibold text-white">Key Findings</h3>

              {result.analysis.key_findings.length === 0 ? (
                <p className="mt-4 text-sm text-[#94a6ba]">
                  No key findings were generated.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {result.analysis.key_findings.map((finding, index) => (
                    <article
                      key={index}
                      className="rounded-xl border border-[#26384b] bg-[#111d2b] p-4"
                    >
                      <h4 className="text-sm font-semibold text-[#70c8e5]">
                        Finding {index + 1}
                      </h4>
                      <p className="mt-3 text-sm leading-7 text-[#c1cfdd]">
                        {finding.finding}
                      </p>

                      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#73869b]">
                        Supporting Evidence IDs
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {finding.evidence_ids.map((id) => (
                          <span
                            key={id}
                            className="rounded-md bg-[#42a5c8]/10 px-3 py-1.5 text-xs text-[#70c8e5]"
                          >
                            Evidence #{id}
                          </span>
                        ))}
                      </div>

                      {finding.caveat?.trim() && (
                        <div className="mt-4 rounded-lg border border-amber-400/25 bg-amber-400/5 p-4">
                          <h5 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                            Evidence Caveat
                          </h5>
                          <p className="mt-2 text-sm leading-6 text-amber-100">
                            {finding.caveat.trim()}
                          </p>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div className="pip-panel p-5 md:p-6">
              <h3 className="text-lg font-semibold text-white">
                Research Limitations
              </h3>
              {result.analysis.research_limitations.length === 0 ? (
                <p className="mt-3 text-sm text-[#94a6ba]">
                  No limitations were reported by the AI.
                </p>
              ) : (
                <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-[#c1cfdd]">
                  {result.analysis.research_limitations.map((limitation, index) => (
                    <li key={index}>{limitation}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pip-panel p-5 md:p-6">
              <h3 className="text-lg font-semibold text-white">
                Source References
              </h3>
              <div className="mt-4 space-y-3">
                {result.sources.map((source) => (
                  <article
                    key={source.id}
                    className="rounded-lg border border-[#26384b] bg-[#111d2b] p-4"
                  >
                    <p className="text-xs font-semibold text-[#70c8e5]">
                      Evidence #{source.id}
                    </p>
                    <p className="mt-2 text-sm font-medium text-white">
                      {source.title}
                    </p>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 block break-all text-xs text-[#70c8e5] underline"
                    >
                      Open Original Source
                    </a>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#c1cfdd]">
                      <span className="rounded bg-[#26384b] px-2 py-1">
                        Verification: {source.verification_status}
                      </span>
                      <span className="rounded bg-[#26384b] px-2 py-1">
                        Classification: {source.source_classification}
                      </span>
                      <span className="rounded bg-[#26384b] px-2 py-1">
                        Freshness: {source.freshness_status}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-5">
              <h3 className="font-semibold text-amber-300">Research Notice</h3>
              <p className="mt-2 text-sm leading-6 text-amber-100">
                {result.notice}
              </p>
              <p className="mt-3 text-xs leading-5 text-amber-200/80">
                AI-generated findings are not independently verified facts.
                Human review is required before relying on them.
              </p>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
