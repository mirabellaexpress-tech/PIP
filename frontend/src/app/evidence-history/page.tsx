
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import API_BASE_URL from "@/lib/api";
import AppShell from "@/components/AppShell";

type VerificationStatus = "unverified" | "verified" | "rejected";

type EvidenceRecord = {
  id: number;
  query: string;
  title: string;
  url: string;
  snippet: string;
  verification_status: VerificationStatus;
  verification_notes: string | null;
  verified_by: number | null;
  verified_at: string | null;
  source_classification: string;
  original_rank: number | null;
  credibility_rank: number | null;
  credibility_score: number | null;
  published_date: string | null;
  freshness_status: string;
  retrieved_at: string;
};

type EvidenceHistoryResponse = {
  total_records: number;
  limit: number;
  offset: number;
  results: EvidenceRecord[];
};

type VerificationAudit = {
  id: number;
  evidence_id: number;
  reviewed_by: number | null;
  previous_status: VerificationStatus;
  new_status: VerificationStatus;
  notes: string;
  reviewed_at: string;
};

const panel =
  "rounded-xl border border-[var(--pip-border)] bg-[var(--pip-panel)]";
const inputClass =
  "pip-input";
const labelClass =
  "mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--pip-muted)]";

export default function EvidenceHistoryPage() {
  const router = useRouter();

  const [records, setRecords] = useState<EvidenceRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [verificationInput, setVerificationInput] = useState("");
  const [classificationInput, setClassificationInput] = useState("");

  const [search, setSearch] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("");
  const [sourceClassification, setSourceClassification] = useState("");
  const [offset, setOffset] = useState(0);

  const [reviewStatuses, setReviewStatuses] = useState<
    Record<number, VerificationStatus>
  >({});
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [savingReview, setSavingReview] = useState<number | null>(null);
  const [reviewErrors, setReviewErrors] = useState<Record<number, string>>({});
  const [reviewMessages, setReviewMessages] = useState<Record<number, string>>(
    {}
  );

  const [expandedHistory, setExpandedHistory] = useState<
    Record<number, boolean>
  >({});
  const [auditHistory, setAuditHistory] = useState<
    Record<number, VerificationAudit[]>
  >({});
  const [loadingHistory, setLoadingHistory] = useState<number | null>(null);

  const limit = 20;

  const loadEvidence = useCallback(async () => {
    const token = sessionStorage.getItem("pip_access_token");

    if (!token) {
      router.replace("/");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
      });

      if (search) params.set("search", search);
      if (verificationStatus) {
        params.set("verification_status", verificationStatus);
      }
      if (sourceClassification) {
        params.set("source_classification", sourceClassification);
      }

      const response = await fetch(
        `${API_BASE_URL}/evidence/history?${params.toString()}`,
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

      setRecords(data.results);
      setTotalRecords(data.total_records);

      setReviewStatuses((previous) => {
        const updated = { ...previous };
        data.results.forEach((record) => {
          updated[record.id] = record.verification_status;
        });
        return updated;
      });

      setReviewNotes((previous) => {
        const updated = { ...previous };
        data.results.forEach((record) => {
          if (updated[record.id] === undefined) {
            updated[record.id] = record.verification_notes || "";
          }
        });
        return updated;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setLoading(false);
    }
  }, [offset, router, search, verificationStatus, sourceClassification]);

  useEffect(() => {
    void loadEvidence();
  }, [loadEvidence]);

  function applyFilters() {
    setSearch(searchInput.trim());
    setVerificationStatus(verificationInput);
    setSourceClassification(classificationInput);
    setOffset(0);
  }

  function clearFilters() {
    setSearchInput("");
    setVerificationInput("");
    setClassificationInput("");
    setSearch("");
    setVerificationStatus("");
    setSourceClassification("");
    setOffset(0);
  }

  async function saveReview(evidenceId: number) {
    const token = sessionStorage.getItem("pip_access_token");

    if (!token) {
      router.replace("/");
      return;
    }

    const status = reviewStatuses[evidenceId] || "unverified";
    const notes = (reviewNotes[evidenceId] || "").trim();

    if ((status === "verified" || status === "rejected") && !notes) {
      setReviewErrors((previous) => ({
        ...previous,
        [evidenceId]:
          "Reviewer notes are required for verified or rejected evidence.",
      }));
      return;
    }

    setSavingReview(evidenceId);
    setReviewErrors((previous) => ({ ...previous, [evidenceId]: "" }));
    setReviewMessages((previous) => ({ ...previous, [evidenceId]: "" }));

    try {
      const response = await fetch(
        `${API_BASE_URL}/evidence/${evidenceId}/verification`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status, notes }),
        }
      );

      if (response.status === 401) {
        sessionStorage.removeItem("pip_access_token");
        router.replace("/");
        return;
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.detail || "Could not save verification review."
        );
      }

      const updatedRecord: EvidenceRecord = await response.json();

      setRecords((previous) =>
        previous.map((record) =>
          record.id === evidenceId ? { ...record, ...updatedRecord } : record
        )
      );

      setReviewStatuses((previous) => ({
        ...previous,
        [evidenceId]: updatedRecord.verification_status,
      }));

      setReviewNotes((previous) => ({
        ...previous,
        [evidenceId]: updatedRecord.verification_notes || "",
      }));

      setReviewMessages((previous) => ({
        ...previous,
        [evidenceId]: "Review successfully saved in database.",
      }));

      await loadAuditHistory(evidenceId);
    } catch (err) {
      setReviewErrors((previous) => ({
        ...previous,
        [evidenceId]:
          err instanceof Error ? err.message : "An unexpected error occurred.",
      }));
    } finally {
      setSavingReview(null);
    }
  }

  async function loadAuditHistory(evidenceId: number) {
    const token = sessionStorage.getItem("pip_access_token");

    if (!token) {
      router.replace("/");
      return;
    }

    setLoadingHistory(evidenceId);

    try {
      const response = await fetch(
        `${API_BASE_URL}/evidence/${evidenceId}/verification-history`,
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
        throw new Error("Review history could not be loaded.");
      }

      const data: VerificationAudit[] = await response.json();

      setAuditHistory((previous) => ({
        ...previous,
        [evidenceId]: data,
      }));
    } catch (err) {
      setReviewErrors((previous) => ({
        ...previous,
        [evidenceId]:
          err instanceof Error ? err.message : "Could not load review history.",
      }));
    } finally {
      setLoadingHistory(null);
    }
  }

  async function toggleAuditHistory(evidenceId: number) {
    const isExpanded = expandedHistory[evidenceId];

    setExpandedHistory((previous) => ({
      ...previous,
      [evidenceId]: !previous[evidenceId],
    }));

    if (!isExpanded && auditHistory[evidenceId] === undefined) {
      await loadAuditHistory(evidenceId);
    }
  }

  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(totalRecords / limit));

  function statusStyle(status: VerificationStatus) {
    if (status === "verified") {
      return "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
    }
    if (status === "rejected") {
      return "border border-red-500/30 bg-red-500/10 text-red-300";
    }
    return "border border-amber-500/30 bg-amber-500/10 text-amber-300";
  }

  function formatDate(value: string | null) {
    if (!value) return "Not available";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  return (
    <AppShell title="Evidence History">
      <main className="pip-grid-background min-h-screen px-4 py-7 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--pip-cyan)]">
                Research archive / Evidence records
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--pip-text)] sm:text-3xl">
                Evidence History
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[var(--pip-muted)]">
                Review saved research evidence, inspect source metadata and
                maintain verification audit records.
              </p>
            </div>

            <div className={`${panel} flex items-center gap-3 px-4 py-3`}>
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <div>
                <p className="text-xs font-semibold text-[var(--pip-text)]">
                  Evidence archive
                </p>
                <p className="text-[11px] text-[var(--pip-muted)]">
                  Authenticated workspace
                </p>
              </div>
            </div>
          </header>

          <section className={`${panel} p-5 sm:p-6`}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--pip-text)]">
                  Search and filters
                </h2>
                <p className="mt-1 text-xs text-[var(--pip-muted)]">
                  Narrow the archive by keyword, review status or source type.
                </p>
              </div>
              <span className="rounded-md border border-[var(--pip-border)] bg-[#111d2b] px-3 py-1.5 text-[11px] uppercase tracking-wider text-[var(--pip-muted)]">
                Query controls
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className={labelClass}>Search evidence</label>
                <input
                  type="text"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") applyFilters();
                  }}
                  placeholder="Title, query or snippet..."
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Verification status</label>
                <select
                  value={verificationInput}
                  onChange={(event) => setVerificationInput(event.target.value)}
                  className={inputClass}
                >
                  <option value="">All statuses</option>
                  <option value="unverified">Unverified</option>
                  <option value="verified">Verified</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Source classification</label>
                <select
                  value={classificationInput}
                  onChange={(event) =>
                    setClassificationInput(event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">All classifications</option>
                  <option value="official">Official</option>
                  <option value="reputable">Reputable</option>
                  <option value="unverified">Unverified</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={applyFilters}
                disabled={loading}
                className="pip-button-primary"
              >
                Apply filters
              </button>
              <button onClick={clearFilters} className="pip-button-secondary">
                Clear filters
              </button>
            </div>
          </section>

          <section className={`${panel} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pip-border)] px-5 py-4 sm:px-6">
              <div>
                <h2 className="font-semibold text-[var(--pip-text)]">
                  Saved evidence
                </h2>
                <p className="mt-1 text-xs text-[var(--pip-muted)]">
                  Evidence records returned by the research archive.
                </p>
              </div>
              <div className="rounded-lg border border-[var(--pip-border)] bg-[#111d2b] px-4 py-2">
                <p className="text-[10px] uppercase tracking-wider text-[var(--pip-muted)]">
                  Matching records
                </p>
                <p className="text-xl font-bold tabular-nums text-[var(--pip-amber)]">
                  {totalRecords}
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {loading && (
                <div className="rounded-lg border border-[var(--pip-border)] bg-[#111d2b] p-5 text-sm text-[var(--pip-muted)]">
                  Loading evidence records...
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                  {error}
                </div>
              )}

              {!loading && !error && records.length === 0 && (
                <div className="rounded-lg border border-dashed border-[var(--pip-border)] bg-[#111d2b] p-8 text-center">
                  <p className="font-medium text-[var(--pip-text)]">
                    No evidence records found
                  </p>
                  <p className="mt-2 text-sm text-[var(--pip-muted)]">
                    Try changing your filters or clearing them to view the
                    available records.
                  </p>
                </div>
              )}

              {!loading && !error && records.length > 0 && (
                <div className="space-y-5">
                  {records.map((record) => {
                    const selectedStatus =
                      reviewStatuses[record.id] || record.verification_status;

                    return (
                      <article
                        key={record.id}
                        className="rounded-xl border border-[var(--pip-border)] bg-[#111d2b] p-5 transition-colors hover:border-[#42617d] sm:p-6"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="font-mono text-xs text-[var(--pip-muted)]">
                            RECORD / {String(record.id).padStart(5, "0")}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            <span
                              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${statusStyle(
                                record.verification_status
                              )}`}
                            >
                              {record.verification_status}
                            </span>
                            <span className="rounded-full border border-[var(--pip-cyan)]/30 bg-[var(--pip-cyan)]/10 px-3 py-1 text-[11px] text-[var(--pip-cyan)]">
                              {record.source_classification || "unknown"}
                            </span>
                          </div>
                        </div>

                        <h3 className="mt-4 break-words text-lg font-semibold leading-snug text-[var(--pip-text)]">
                          {record.title}
                        </h3>

                        <p className="mt-2 text-xs text-[var(--pip-muted)]">
                          Search query: {record.query}
                        </p>

                        <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#c2cfdd]">
                          {record.snippet || "No description available."}
                        </p>

                        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          {[
                            ["Credibility score", record.credibility_score ?? "Not available"],
                            ["Freshness", record.freshness_status || "Unknown"],
                            ["Original rank", record.original_rank ?? "Not available"],
                            ["Credibility rank", record.credibility_rank ?? "Not available"],
                            ["Published date", record.published_date || "Unknown"],
                            ["Retrieved at", formatDate(record.retrieved_at)],
                            ["Last reviewer", record.verified_by ?? "Not reviewed"],
                            ["Last review time", formatDate(record.verified_at)],
                          ].map(([label, value]) => (
                            <div
                              key={String(label)}
                              className="rounded-lg border border-[var(--pip-border)] bg-[#172638] px-3 py-3"
                            >
                              <p className="text-[10px] uppercase tracking-wider text-[var(--pip-muted)]">
                                {label}
                              </p>
                              <p className="mt-1 break-words text-sm font-medium text-[var(--pip-text)]">
                                {value}
                              </p>
                            </div>
                          ))}
                        </div>

                        {record.verification_notes && (
                          <div className="mt-4 rounded-lg border border-[var(--pip-border)] bg-[#172638] p-4">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--pip-muted)]">
                              Latest reviewer notes
                            </p>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--pip-text)]">
                              {record.verification_notes}
                            </p>
                          </div>
                        )}

                        <a
                          href={record.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-5 inline-flex max-w-full items-center gap-2 break-all text-sm font-medium text-[var(--pip-cyan)] hover:underline"
                        >
                          Open original source
                          <span aria-hidden="true">↗</span>
                        </a>

                        <div className="mt-6 border-t border-[var(--pip-border)] pt-5">
                          <div className="mb-4">
                            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--pip-amber)]">
                              Review workspace
                            </p>
                            <h4 className="mt-1 font-semibold text-[var(--pip-text)]">
                              Evidence verification
                            </h4>
                          </div>

                          <div className="grid gap-4 md:grid-cols-2">
                            <div>
                              <label className={labelClass}>Review status</label>
                              <select
                                value={selectedStatus}
                                onChange={(event) =>
                                  setReviewStatuses((previous) => ({
                                    ...previous,
                                    [record.id]: event.target
                                      .value as VerificationStatus,
                                  }))
                                }
                                className={inputClass}
                              >
                                <option value="unverified">Unverified</option>
                                <option value="verified">Verified</option>
                                <option value="rejected">Rejected</option>
                              </select>
                            </div>

                            <div>
                              <label className={labelClass}>Reviewer notes</label>
                              <textarea
                                value={reviewNotes[record.id] ?? ""}
                                onChange={(event) =>
                                  setReviewNotes((previous) => ({
                                    ...previous,
                                    [record.id]: event.target.value,
                                  }))
                                }
                                rows={3}
                                maxLength={10000}
                                placeholder="Explain your review and supporting evidence..."
                                className={`${inputClass} resize-y`}
                              />
                            </div>
                          </div>

                          <button
                            onClick={() => saveReview(record.id)}
                            disabled={savingReview === record.id}
                            className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-5 py-2.5 text-sm font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
                          >
                            {savingReview === record.id
                              ? "Saving review..."
                              : "Save review"}
                          </button>

                          {reviewMessages[record.id] && (
                            <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
                              {reviewMessages[record.id]}
                            </p>
                          )}

                          {reviewErrors[record.id] && (
                            <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                              {reviewErrors[record.id]}
                            </p>
                          )}

                          <div className="mt-5">
                            <button
                              onClick={() => void toggleAuditHistory(record.id)}
                              className="pip-button-secondary text-sm"
                            >
                              {expandedHistory[record.id]
                                ? "Hide review history"
                                : "View review history"}
                            </button>

                            {expandedHistory[record.id] && (
                              <div className="mt-4 rounded-lg border border-[var(--pip-border)] bg-[#172638] p-4">
                                <h5 className="mb-4 font-semibold text-[var(--pip-text)]">
                                  Verification audit history
                                </h5>

                                {loadingHistory === record.id && (
                                  <p className="text-sm text-[var(--pip-muted)]">
                                    Loading review history...
                                  </p>
                                )}

                                {loadingHistory !== record.id &&
                                  auditHistory[record.id]?.length === 0 && (
                                    <p className="text-sm text-[var(--pip-muted)]">
                                      No review history available.
                                    </p>
                                  )}

                                {loadingHistory !== record.id &&
                                  auditHistory[record.id]?.map((audit) => (
                                    <div
                                      key={audit.id}
                                      className="mb-3 rounded-lg border border-[var(--pip-border)] bg-[#111d2b] p-4 last:mb-0"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-mono text-xs text-[var(--pip-muted)]">
                                          AUDIT / {audit.id}
                                        </span>
                                        <span className="text-xs text-[var(--pip-muted)]">
                                          {formatDate(audit.reviewed_at)}
                                        </span>
                                      </div>

                                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                        <div>
                                          <p className={labelClass}>
                                            Previous status
                                          </p>
                                          <span
                                            className={`inline-flex rounded-full px-3 py-1 text-xs ${statusStyle(
                                              audit.previous_status
                                            )}`}
                                          >
                                            {audit.previous_status}
                                          </span>
                                        </div>
                                        <div>
                                          <p className={labelClass}>
                                            New status
                                          </p>
                                          <span
                                            className={`inline-flex rounded-full px-3 py-1 text-xs ${statusStyle(
                                              audit.new_status
                                            )}`}
                                          >
                                            {audit.new_status}
                                          </span>
                                        </div>
                                      </div>

                                      <p className="mt-3 text-xs text-[var(--pip-muted)]">
                                        Reviewer ID:{" "}
                                        {audit.reviewed_by ?? "Unknown"}
                                      </p>
                                      <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--pip-text)]">
                                        Notes: {audit.notes || "No notes"}
                                      </p>
                                    </div>
                                  ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {!loading && !error && totalRecords > 0 && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pip-border)] pt-5">
                  <div>
                    <p className="text-sm font-medium text-[var(--pip-text)]">
                      Page {currentPage} of {totalPages}
                    </p>
                    <p className="mt-1 text-xs text-[var(--pip-muted)]">
                      Showing up to {limit} records per page.
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setOffset(Math.max(0, offset - limit))}
                      disabled={offset === 0 || loading}
                      className="pip-button-secondary"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setOffset(offset + limit)}
                      disabled={offset + limit >= totalRecords || loading}
                      className="pip-button-secondary"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          <p className="px-1 text-xs leading-5 text-[var(--pip-muted)]">
            Research integrity note: source classification and credibility
            indicators are metadata, not proof that a source or claim is true.
            Verification status reflects the recorded review decision.
          </p>
        </div>
      </main>
    </AppShell>
  );
}
