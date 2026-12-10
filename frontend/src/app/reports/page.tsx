
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import API_BASE_URL from "@/lib/api";

type Investigation = {
  id: number;
  user_id: number;
  title: string;
  description: string;
  status: "open" | "in_progress" | "completed" | "archived";
  created_at: string;
  updated_at: string;
};

type Evidence = {
  id: number;
  title: string;
  url: string;
  verification_status: string;
  credibility_score: number;
};

type ResearchReport = {
  id: number;
  user_id: number;
  investigation_id: number;
  title: string;
  executive_summary: string;
  key_findings: string;
  research_limitations: string;
  status: "draft" | "final";
  created_at: string;
  updated_at: string;
};

export default function ReportsPage() {
  const router = useRouter();

  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [reportTitle, setReportTitle] = useState("");
  const [executiveSummary, setExecutiveSummary] = useState("");
  const [keyFindings, setKeyFindings] = useState("");
  const [researchLimitations, setResearchLimitations] = useState("");
  const [savedReportId, setSavedReportId] = useState<number | null>(null);
  const [savingReport, setSavingReport] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [error, setError] = useState("");

  const getHeaders = useCallback(() => {
    const token = sessionStorage.getItem("pip_access_token");

    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  }, []);

  const loadInvestigations = useCallback(async () => {
    try {
      setError("");

      const token = sessionStorage.getItem("pip_access_token");

      if (!token) {
        router.replace("/");
        return;
      }

      const response = await fetch(`${API_BASE_URL}/investigations`, {
        headers: getHeaders(),
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(
          "Investigations load nahi ho sakin. Login check karein."
        );
      }

      const data = await response.json();
      const results: Investigation[] = data.results || [];

      setInvestigations(results);

      if (results.length > 0) {
        setSelectedId(String(results[0].id));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [getHeaders, router]);

  const loadEvidence = useCallback(
    async (id: number) => {
      try {
        setEvidenceLoading(true);
        setError("");

        const response = await fetch(
          `${API_BASE_URL}/investigations/${id}/evidence`,
          {
            headers: getHeaders(),
            cache: "no-store",
          }
        );

        if (!response.ok) {
          throw new Error("Linked evidence load nahi ho saka.");
        }

        const data = await response.json();
        setEvidence(data.results || []);
      } catch (err) {
        setEvidence([]);
        setError(
          err instanceof Error ? err.message : "Evidence load failed."
        );
      } finally {
        setEvidenceLoading(false);
      }
    },
    [getHeaders]
  );

  const loadSavedReports = useCallback(
    async (investigationId: number) => {
      try {
        setError("");

        const response = await fetch(`${API_BASE_URL}/reports`, {
          headers: getHeaders(),
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Saved reports load nahi ho sakin.");
        }

        const data = await response.json();

        const matchingReports: ResearchReport[] = (
          data.results || []
        ).filter(
          (report: ResearchReport) =>
            report.investigation_id === investigationId
        );

        if (matchingReports.length > 0) {
          const latestReport = matchingReports[0];

          setSavedReportId(latestReport.id);
          setReportTitle(latestReport.title);
          setExecutiveSummary(latestReport.executive_summary);
          setKeyFindings(latestReport.key_findings);
          setResearchLimitations(latestReport.research_limitations);
          setSaveMessage("Saved report loaded.");
        } else {
          setSavedReportId(null);
          setReportTitle("");
          setExecutiveSummary("");
          setKeyFindings("");
          setResearchLimitations("");
          setSaveMessage("");
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Saved reports load failed."
        );
      }
    },
    [getHeaders]
  );

  const saveReport = async () => {
    if (!selectedId) {
      setError("Pehle investigation select karein.");
      return;
    }

    if (!reportTitle.trim()) {
      setError("Report title zaroor enter karein.");
      return;
    }

    try {
      setSavingReport(true);
      setError("");
      setSaveMessage("");

      const reportData = {
        investigation_id: Number(selectedId),
        title: reportTitle.trim(),
        executive_summary: executiveSummary,
        key_findings: keyFindings,
        research_limitations: researchLimitations,
      };

      const isUpdating = savedReportId !== null;

      const response = await fetch(
        isUpdating
          ? `${API_BASE_URL}/reports/${savedReportId}`
          : `${API_BASE_URL}/reports`,
        {
          method: isUpdating ? "PATCH" : "POST",
          headers: getHeaders(),
          body: JSON.stringify(reportData),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.detail || "Report save nahi ho saki."
        );
      }

      const savedReport: ResearchReport = await response.json();

      setSavedReportId(savedReport.id);
      setReportTitle(savedReport.title);
      setSaveMessage(
        isUpdating
          ? "Report successfully updated in database."
          : "Report successfully saved in database."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Report save failed."
      );
    } finally {
      setSavingReport(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadInvestigations();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadInvestigations]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (selectedId) {
        void loadEvidence(Number(selectedId));
        void loadSavedReports(Number(selectedId));
      } else {
        setEvidence([]);
        setSavedReportId(null);
        setReportTitle("");
        setExecutiveSummary("");
        setKeyFindings("");
        setResearchLimitations("");
        setSaveMessage("");
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [selectedId, loadEvidence, loadSavedReports]);

  const selectedInvestigation = investigations.find(
    (item) => item.id === Number(selectedId)
  );

  function printReport() {
    window.print();
  }

  if (loading) {
    return (
      <AppShell title="Research Reports">
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="pip-panel p-8 text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-slate-600 border-t-cyan-400" />
            <p className="text-sm text-slate-300">Loading research reports...</p>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Research Reports">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="pip-grid-background rounded-xl border border-[#26384b] bg-[#142235] p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
                  Intelligence Documentation
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
                Research Reports
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                Prepare, review and preserve structured research reports
                linked to your investigations.
              </p>
            </div>

            <div className="rounded-lg border border-[#354b60] bg-[#101c2a] px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Workspace
              </p>
              <p className="mt-1 text-sm font-semibold text-cyan-300">
                Report Builder
              </p>
            </div>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-900 bg-red-950/60 p-4 text-sm text-red-300"
          >
            <span className="font-semibold">Attention: </span>
            {error}
          </div>
        )}

        <section className="pip-panel p-5 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                Report Context
              </p>
              <h2 className="mt-1 text-lg font-semibold text-white">
                Select Investigation
              </h2>
            </div>
            <span className="rounded-md border border-[#354b60] bg-[#101c2a] px-3 py-1.5 text-xs text-slate-400">
              {investigations.length} available
            </span>
          </div>

          {investigations.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#354b60] bg-[#111e2c] p-6 text-center">
              <p className="font-medium text-slate-200">
                No investigations found
              </p>
              <p className="mt-2 text-sm text-slate-400">
                Create an investigation before preparing a report.
              </p>
              <button
                type="button"
                onClick={() => router.push("/investigations")}
                className="pip-button-secondary mt-4"
              >
                Open Investigations
              </button>
            </div>
          ) : (
            <select
              value={selectedId}
              onChange={(event) => setSelectedId(event.target.value)}
              className="pip-input"
            >
              {investigations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} — ID: {item.id}
                </option>
              ))}
            </select>
          )}
        </section>

        {selectedInvestigation && (
          <div id="research-report" className="space-y-6">
            <section className="pip-panel overflow-hidden print:border-0 print:bg-white print:text-black">
              <div className="border-b border-[#26384b] bg-[#1a2b3e] px-5 py-4 print:bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-400 print:text-black">
                      Prepared Research Document
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-white print:text-black">
                      {reportTitle || selectedInvestigation.title}
                    </h2>
                  </div>
                  <span className="rounded-md border border-[#354b60] px-3 py-1.5 text-xs text-slate-300 print:text-black">
                    Investigation #{selectedInvestigation.id}
                  </span>
                </div>
              </div>

              <div className="space-y-6 p-5 md:p-7">
                <div>
                  <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-cyan-300 print:text-black">
                    01 / Executive Summary
                  </h3>
                  <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300 print:text-black">
                    {executiveSummary || "No executive summary provided."}
                  </p>
                </div>

                <div className="border-t border-[#26384b] pt-5 print:border-slate-300">
                  <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-cyan-300 print:text-black">
                    02 / Key Findings
                  </h3>
                  <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300 print:text-black">
                    {keyFindings || "No key findings provided."}
                  </p>
                </div>

                <div className="border-t border-[#26384b] pt-5 print:border-slate-300">
                  <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-amber-400 print:text-black">
                    03 / Limitations and Research Gaps
                  </h3>
                  <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300 print:text-black">
                    {researchLimitations || "No limitations provided."}
                  </p>
                </div>
              </div>
            </section>

            <section className="pip-panel p-5 md:p-6 print:hidden">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                    Documentation Workspace
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-white">
                    Professional Report Builder
                  </h2>
                </div>
                <span className="rounded-md border border-[#354b60] bg-[#101c2a] px-3 py-1.5 text-xs text-slate-400">
                  {savedReportId !== null ? `Report #${savedReportId}` : "New report"}
                </span>
              </div>

              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="report-title"
                    className="mb-2 block text-sm font-medium text-slate-300"
                  >
                    Report Title
                  </label>
                  <input
                    id="report-title"
                    type="text"
                    value={reportTitle}
                    onChange={(event) => setReportTitle(event.target.value)}
                    placeholder="Enter report title"
                    className="pip-input"
                  />
                </div>

                <div>
                  <label
                    htmlFor="executive-summary"
                    className="mb-2 block text-sm font-medium text-slate-300"
                  >
                    Executive Summary
                  </label>
                  <textarea
                    id="executive-summary"
                    value={executiveSummary}
                    onChange={(event) => setExecutiveSummary(event.target.value)}
                    placeholder="Write a concise summary of the research..."
                    rows={5}
                    className="pip-input resize-y leading-6"
                  />
                </div>

                <div>
                  <label
                    htmlFor="key-findings"
                    className="mb-2 block text-sm font-medium text-slate-300"
                  >
                    Key Findings
                  </label>
                  <textarea
                    id="key-findings"
                    value={keyFindings}
                    onChange={(event) => setKeyFindings(event.target.value)}
                    placeholder="Document the important findings..."
                    rows={5}
                    className="pip-input resize-y leading-6"
                  />
                </div>

                <div>
                  <label
                    htmlFor="research-limitations"
                    className="mb-2 block text-sm font-medium text-slate-300"
                  >
                    Limitations and Research Gaps
                  </label>
                  <textarea
                    id="research-limitations"
                    value={researchLimitations}
                    onChange={(event) => setResearchLimitations(event.target.value)}
                    placeholder="Describe missing information and verification limitations..."
                    rows={4}
                    className="pip-input resize-y leading-6"
                  />
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#26384b] pt-5">
                <button
                  type="button"
                  onClick={saveReport}
                  disabled={savingReport || !selectedId}
                  className="pip-button-primary"
                >
                  {savingReport
                    ? "Saving..."
                    : savedReportId !== null
                      ? "Update Saved Report"
                      : "Save Report"}
                </button>

                {saveMessage && (
                  <p role="status" className="text-sm text-emerald-400">
                    {saveMessage}
                  </p>
                )}
              </div>
            </section>

            <section className="pip-panel p-5 md:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                    Supporting Material
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-white">
                    Research Evidence
                  </h2>
                </div>
                <span className="rounded-md border border-[#354b60] bg-[#101c2a] px-3 py-1.5 text-xs text-slate-400">
                  {evidenceLoading ? "Loading..." : `${evidence.length} linked items`}
                </span>
              </div>

              {evidenceLoading ? (
                <p className="text-sm text-slate-400">Loading evidence...</p>
              ) : evidence.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#354b60] bg-[#111e2c] p-6 text-center">
                  <p className="text-sm text-slate-400">
                    No linked evidence found for this investigation.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {evidence.map((item) => (
                    <article
                      key={item.id}
                      className="pip-panel pip-panel-hover min-w-0 p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="break-words font-semibold text-slate-100">
                          {item.title}
                        </h3>
                        <span className="shrink-0 rounded-md border border-[#354b60] bg-[#101c2a] px-2 py-1 text-[10px] text-slate-400">
                          #{item.id}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <div className="rounded-lg bg-[#101c2a] p-3">
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">
                            Verification
                          </p>
                          <p className="mt-1 break-words text-sm text-slate-200">
                            {item.verification_status}
                          </p>
                        </div>
                        <div className="rounded-lg bg-[#101c2a] p-3">
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">
                            Credibility Score
                          </p>
                          <p className="mt-1 text-sm font-semibold text-cyan-300">
                            {item.credibility_score}/100
                          </p>
                        </div>
                      </div>

                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-block break-all text-sm text-cyan-400 hover:underline"
                      >
                        Open original source ↗
                      </a>

                      <p className="mt-3 border-t border-[#26384b] pt-3 text-xs leading-5 text-amber-400">
                        Source evidence is not automatically verified.
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <div className="flex flex-wrap gap-3 print:hidden">
              <button
                type="button"
                onClick={printReport}
                disabled={evidenceLoading}
                className="pip-button-primary"
              >
                Print / Save as PDF
              </button>

              <button
                type="button"
                onClick={() => loadEvidence(Number(selectedId))}
                disabled={evidenceLoading}
                className="pip-button-secondary"
              >
                {evidenceLoading ? "Refreshing..." : "Refresh Evidence"}
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
