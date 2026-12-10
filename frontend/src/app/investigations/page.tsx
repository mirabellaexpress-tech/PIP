
"use client";

import { useCallback, useEffect, useState } from "react";
import API_BASE_URL from "@/lib/api";
import AppShell from "@/components/AppShell";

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

function getStatusStyle(status: Investigation["status"]) {
  switch (status) {
    case "open":
      return "border-cyan-800 bg-cyan-950/30 text-cyan-300";
    case "in_progress":
      return "border-amber-800 bg-amber-950/30 text-amber-300";
    case "completed":
      return "border-green-800 bg-green-950/30 text-green-300";
    case "archived":
      return "border-slate-700 bg-slate-800 text-slate-400";
    default:
      return "border-slate-700 bg-slate-800 text-slate-400";
  }
}

export default function InvestigationsPage() {
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [selected, setSelected] = useState<Investigation | null>(null);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [evidenceId, setEvidenceId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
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
      const response = await fetch(`${API_BASE_URL}/investigations`, {
        headers: getHeaders(),
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Investigations load nahi ho sakin. Login check karein.");
      }

      const data = await response.json();
      setInvestigations(data.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  const loadEvidence = useCallback(async (id: number) => {
    try {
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
      setError(err instanceof Error ? err.message : "Evidence load failed.");
    }
  }, [getHeaders]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadInvestigations();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [loadInvestigations]);

  async function createInvestigation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim()) {
      setError("Investigation title zaroori hai.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/investigations`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Investigation create nahi hui.");
      }

      setTitle("");
      setDescription("");
      setMessage("Investigation successfully create ho gayi.");
      await loadInvestigations();
      setSelected(data);
      setEvidence([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed.");
    } finally {
      setSaving(false);
    }
  }

  async function updateInvestigation(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!selected) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/investigations/${selected.id}`,
        {
          method: "PATCH",
          headers: getHeaders(),
          body: JSON.stringify({
            title: selected.title,
            description: selected.description,
            status: selected.status,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Update failed.");
      }

      setSelected(data);
      setMessage("Investigation successfully update ho gayi.");
      await loadInvestigations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  }

  async function archiveInvestigation(id: number) {
    if (!window.confirm("Kya aap is investigation ko archive karna chahte hain?")) {
      return;
    }

    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_BASE_URL}/investigations/${id}`, {
        method: "DELETE",
        headers: getHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Archive failed.");
      }

      setSelected(null);
      setEvidence([]);
      setMessage("Investigation archive ho gayi.");
      await loadInvestigations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archive failed.");
    }
  }

  async function linkEvidence(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selected || !evidenceId.trim()) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/investigations/${selected.id}/evidence`,
        {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ evidence_id: Number(evidenceId) }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Evidence link nahi ho saka.");
      }

      setEvidenceId("");
      setMessage("Evidence successfully link ho gaya.");
      await loadEvidence(selected.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Link failed.");
    }
  }

  async function unlinkEvidence(id: number) {
    if (!selected) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/investigations/${selected.id}/evidence/${id}`,
        {
          method: "DELETE",
          headers: getHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Evidence unlink nahi hua.");
      }

      setMessage("Evidence successfully unlink ho gaya.");
      await loadEvidence(selected.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unlink failed.");
    }
  }

  function selectInvestigation(item: Investigation) {
    setSelected(item);
    setError("");
    setMessage("");
    void loadEvidence(item.id);
  }

  return (
    <AppShell title="Investigations">
      <main className="pip-grid-background min-h-screen px-4 py-7 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                Case Management
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Investigation Management
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Create, manage and organize your research investigations.
              </p>
            </div>

            <div className="rounded-lg border border-cyan-800/60 bg-cyan-950/30 px-3 py-2 text-xs text-cyan-300">
              Investigation Workspace
            </div>
          </header>

          {message && (
            <div
              role="status"
              className="rounded-lg border border-green-800 bg-green-950/30 p-3 text-sm text-green-300"
            >
              {message}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-800 bg-red-950/30 p-3 text-sm text-red-300"
            >
              {error}
            </div>
          )}

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="pip-panel overflow-hidden">
              <div className="border-b border-[var(--pip-border)] px-5 py-4">
                <h2 className="font-semibold text-white">
                  Create Investigation
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Start a new research case
                </p>
              </div>

              <form onSubmit={createInvestigation} className="space-y-5 p-5">
                <div>
                  <label
                    htmlFor="investigation-title"
                    className="mb-2 block text-sm text-slate-300"
                  >
                    Investigation Title
                  </label>
                  <input
                    id="investigation-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={200}
                    required
                    placeholder="Enter investigation title"
                    className="pip-input"
                  />
                </div>

                <div>
                  <label
                    htmlFor="investigation-description"
                    className="mb-2 block text-sm text-slate-300"
                  >
                    Description
                  </label>
                  <textarea
                    id="investigation-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={5000}
                    rows={5}
                    placeholder="Describe this investigation"
                    className="pip-input resize-y"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Maximum title: 200 characters
                  </span>
                  <button
                    type="submit"
                    disabled={saving}
                    className="pip-button-primary"
                  >
                    {saving ? "Saving..." : "Create Investigation"}
                  </button>
                </div>
              </form>
            </section>

            <section className="pip-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pip-border)] px-5 py-4">
                <div>
                  <h2 className="font-semibold text-white">
                    Your Investigations
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Select a case to view its details
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadInvestigations()}
                  className="pip-button-secondary text-xs"
                >
                  Refresh
                </button>
              </div>

              <div className="max-h-[520px] space-y-3 overflow-y-auto p-5">
                {loading ? (
                  <p className="text-sm text-slate-400">
                    Loading investigations...
                  </p>
                ) : investigations.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[var(--pip-border)] p-6 text-center">
                    <p className="text-sm text-slate-300">
                      No investigations found.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Create an investigation to get started.
                    </p>
                  </div>
                ) : (
                  investigations.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => selectInvestigation(item)}
                      className={`w-full rounded-lg border p-4 text-left transition ${
                        selected?.id === item.id
                          ? "border-cyan-600 bg-cyan-950/20"
                          : "border-[var(--pip-border)] bg-[#111d2b] hover:border-slate-500 hover:bg-[#1b2b3c]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="font-medium text-slate-100">
                          {item.title}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] ${getStatusStyle(item.status)}`}
                        >
                          {item.status.replace("_", " ")}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        Investigation ID: {item.id}
                      </p>
                      {item.description && (
                        <p className="mt-2 line-clamp-2 text-sm text-slate-400">
                          {item.description}
                        </p>
                      )}
                    </button>
                  ))
                )}
              </div>
            </section>
          </div>

          {selected && (
            <section className="pip-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pip-border)] px-5 py-4 sm:px-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-400">
                    Selected Case
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-white">
                    Investigation Details
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    ID: {selected.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void archiveInvestigation(selected.id)}
                  className="rounded-lg border border-red-800 px-4 py-2 text-sm text-red-300 transition hover:bg-red-950/50"
                >
                  Archive Investigation
                </button>
              </div>

              <div className="grid gap-7 p-5 sm:p-6 xl:grid-cols-2">
                <div>
                  <h3 className="mb-4 text-sm font-semibold text-slate-200">
                    Case Information
                  </h3>

                  <form onSubmit={updateInvestigation} className="space-y-4">
                    <div>
                      <label
                        htmlFor="edit-investigation-title"
                        className="mb-2 block text-sm text-slate-300"
                      >
                        Title
                      </label>
                      <input
                        id="edit-investigation-title"
                        value={selected.title}
                        onChange={(event) =>
                          setSelected({
                            ...selected,
                            title: event.target.value,
                          })
                        }
                        maxLength={200}
                        required
                        className="pip-input"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="edit-investigation-description"
                        className="mb-2 block text-sm text-slate-300"
                      >
                        Description
                      </label>
                      <textarea
                        id="edit-investigation-description"
                        value={selected.description}
                        onChange={(event) =>
                          setSelected({
                            ...selected,
                            description: event.target.value,
                          })
                        }
                        maxLength={5000}
                        rows={4}
                        className="pip-input resize-y"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="investigation-status"
                        className="mb-2 block text-sm text-slate-300"
                      >
                        Status
                      </label>
                      <select
                        id="investigation-status"
                        value={selected.status}
                        onChange={(event) =>
                          setSelected({
                            ...selected,
                            status: event.target.value as Investigation["status"],
                          })
                        }
                        className="pip-input"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={saving}
                      className="pip-button-primary"
                    >
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                  </form>
                </div>

                <div>
                  <h3 className="mb-1 text-sm font-semibold text-slate-200">
                    Linked Research Evidence
                  </h3>
                  <p className="mb-4 text-xs text-slate-500">
                    Link saved evidence records to this investigation.
                  </p>

                  <form onSubmit={linkEvidence} className="mb-5 flex flex-wrap gap-3">
                    <input
                      type="number"
                      min="1"
                      value={evidenceId}
                      onChange={(event) => setEvidenceId(event.target.value)}
                      placeholder="Enter Evidence ID"
                      required
                      className="pip-input min-w-0 flex-1"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-green-800 bg-green-950/40 px-4 py-2 text-sm font-semibold text-green-300 transition hover:bg-green-900/40"
                    >
                      Link Evidence
                    </button>
                  </form>

                  {evidence.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[var(--pip-border)] p-5 text-sm text-slate-400">
                      No linked evidence found.
                    </div>
                  ) : (
                    <div className="max-h-[460px] space-y-3 overflow-y-auto">
                      {evidence.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-[var(--pip-border)] bg-[#111d2b] p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="break-words font-medium text-slate-100">
                                {item.title}
                              </p>
                              <p className="mt-2 text-xs text-slate-500">
                                Evidence ID: {item.id}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                Verification: {item.verification_status}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                Credibility score: {item.credibility_score}
                              </p>
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-3 inline-block break-all text-xs font-medium text-cyan-300 hover:text-cyan-200"
                              >
                                Open Original Source ↗
                              </a>
                            </div>

                            <button
                              type="button"
                              onClick={() => void unlinkEvidence(item.id)}
                              className="rounded-lg border border-red-800 px-3 py-2 text-xs text-red-300 transition hover:bg-red-950/50"
                            >
                              Unlink
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
    </AppShell>
  );
}
