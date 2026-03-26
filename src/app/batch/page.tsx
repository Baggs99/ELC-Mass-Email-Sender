"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { MESSAGE_TEMPLATES } from "@/lib/constants";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  outreachStatus: string;
}

export default function BatchPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [includeLinkedIn, setIncludeLinkedIn] = useState(true);
  const [includeSuppressed, setIncludeSuppressed] = useState(false);
  const [regenerateAll, setRegenerateAll] = useState(false);
  const [templateType, setTemplateType] = useState("warm_professional");
  const [progress, setProgress] = useState<{
    current: number;
    total: number;
    currentName: string;
  } | null>(null);
  const [result, setResult] = useState<{
    total: number;
    succeeded: number;
    failed: number;
  } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    const url = includeSuppressed ? "/api/contacts" : "/api/contacts?outreachEligible=true";
    fetch(url)
      .then((r) => r.json())
      .then(setContacts)
      .finally(() => setLoading(false));
  }, [includeSuppressed]);

  const notContacted = contacts.filter((c) => c.outreachStatus === "not_contacted");
  const selectableContacts = regenerateAll ? contacts : notContacted;

  function toggleAll() {
    if (selectedIds.size === selectableContacts.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(selectableContacts.map((c) => c.id)));
    }
  }

  function toggleOne(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  }

  async function handleBulkDownload() {
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch("/api/export/eml-batch-all");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const message = data.details || data.error || "Download failed";
        throw new Error(message);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ELC_Outreach_EML_All_${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloading(false);
    }
  }

  async function handleBatchGenerate() {
    if (selectedIds.size === 0) return;
    setGenerating(true);
    setResult(null);
    setProgress(null);
    try {
      const res = await fetch("/api/batch-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactIds: Array.from(selectedIds),
          includeLinkedIn,
          templateType,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      if (!res.body) throw new Error("No response body");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.done) {
              setResult({
                total: data.total,
                succeeded: data.succeeded,
                failed: data.failed,
              });
              setSelectedIds(new Set());
            } else {
              setProgress({
                current: data.current,
                total: data.total,
                currentName: data.currentName ?? "",
              });
            }
          } catch {
            // skip malformed
          }
        }
      }
    } catch (err) {
      setResult({ total: 0, succeeded: 0, failed: 1 });
    } finally {
      setGenerating(false);
      setProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Batch Generation</h1>
      <p className="text-slate-600">
        Generate personalized emails for multiple contacts at once.
      </p>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={includeLinkedIn}
              onChange={(e) => setIncludeLinkedIn(e.target.checked)}
            />
            <span className="text-sm">Include LinkedIn messages</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={includeSuppressed}
              onChange={(e) => setIncludeSuppressed(e.target.checked)}
            />
            <span className="text-sm">Include suppressed (registered / do not contact)</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={regenerateAll}
              onChange={(e) => setRegenerateAll(e.target.checked)}
            />
            <span className="text-sm">Include already drafted (regenerate all)</span>
          </label>
          <div>
            <label className="mb-1 block text-xs text-slate-600">Template</label>
            <select
              value={templateType}
              onChange={(e) => setTemplateType(e.target.value)}
              className="rounded border border-slate-300 px-2 py-1 text-sm"
            >
              {Object.entries(MESSAGE_TEMPLATES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="mb-4 text-sm text-slate-600">
          {regenerateAll
            ? `${contacts.length} contacts (including already drafted).`
            : `${notContacted.length} contacts not yet contacted.`}
        </p>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleBulkDownload}
            disabled={generating || loading}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {downloading ? "Downloading…" : "Download all drafted emails (.eml zip)"}
          </button>
          {downloadError && (
            <span className="text-sm text-red-600">{downloadError}</span>
          )}
        </div>

        {selectableContacts.length === 0 ? (
          <p className="text-slate-500">
            {regenerateAll
              ? "No contacts match the current filters."
              : <>All contacts have emails.{" "}
                  <button
                    type="button"
                    onClick={() => setRegenerateAll(true)}
                    className="font-medium text-[#00356b] hover:underline"
                  >
                    Include already drafted
                  </button>
                  {" "}to regenerate.{" "}
                </>}
            <Link href="/upload" className="text-[#00356b] hover:underline">
              Upload more
            </Link>
          </p>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-4">
              <button
                onClick={toggleAll}
                className="text-sm font-medium text-[#00356b] hover:underline"
              >
                {selectedIds.size === selectableContacts.length ? "Deselect all" : "Select all"}
              </button>
              <span className="text-sm text-slate-500">{selectedIds.size} selected</span>
            </div>
            <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200">
              {selectableContacts.map((c) => (
                <label
                  key={c.id}
                  className="flex cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-2 hover:bg-slate-50 last:border-0"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(c.id)}
                    onChange={() => toggleOne(c.id)}
                  />
                  <span className="font-medium">
                    {c.firstName} {c.lastName}
                  </span>
                </label>
              ))}
            </div>
            {generating && progress && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">
                    Generating {progress.current} of {progress.total}…
                  </span>
                  <span className="text-slate-500 truncate max-w-[200px]" title={progress.currentName}>
                    {progress.currentName}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#00356b] transition-all duration-300 ease-out"
                    style={{ width: `${(progress.current / progress.total) * 100}%` }}
                  />
                </div>
              </div>
            )}
            <div className="mt-4">
              <button
                onClick={handleBatchGenerate}
                disabled={selectedIds.size === 0 || generating}
                className="rounded-lg bg-[#00356b] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
              >
                {generating ? "Generating…" : `Generate ${selectedIds.size} emails`}
              </button>
            </div>
          </>
        )}
      </div>

      {result && (
        <div
          className={`rounded-xl border p-6 ${
            result.failed > 0 ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"
          }`}
        >
          <p className="font-medium">Batch complete</p>
          <p className="mt-1 text-sm">Succeeded: {result.succeeded} | Failed: {result.failed}</p>
        </div>
      )}

      <Link href="/studio" className="text-sm font-medium text-[#00356b] hover:underline">
        ← Message Studio
      </Link>
    </div>
  );
}
