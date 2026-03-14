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
  const [templateType, setTemplateType] = useState("warm_professional");
  const [result, setResult] = useState<{
    total: number;
    succeeded: number;
    failed: number;
  } | null>(null);

  useEffect(() => {
    const url = includeSuppressed ? "/api/contacts" : "/api/contacts?outreachEligible=true";
    fetch(url)
      .then((r) => r.json())
      .then(setContacts)
      .finally(() => setLoading(false));
  }, [includeSuppressed]);

  const notContacted = contacts.filter((c) => c.outreachStatus === "not_contacted");

  function toggleAll() {
    if (selectedIds.size === notContacted.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(notContacted.map((c) => c.id)));
    }
  }

  function toggleOne(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  }

  async function handleBatchGenerate() {
    if (selectedIds.size === 0) return;
    setGenerating(true);
    setResult(null);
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
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setResult(data);
      setSelectedIds(new Set());
    } catch {
      setResult({ total: 0, succeeded: 0, failed: 1 });
    } finally {
      setGenerating(false);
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
          {notContacted.length} contacts not yet contacted.
        </p>

        {notContacted.length === 0 ? (
          <p className="text-slate-500">
            All contacts have emails.{" "}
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
                {selectedIds.size === notContacted.length ? "Deselect all" : "Select all"}
              </button>
              <span className="text-sm text-slate-500">{selectedIds.size} selected</span>
            </div>
            <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200">
              {notContacted.map((c) => (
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
            <button
              onClick={handleBatchGenerate}
              disabled={selectedIds.size === 0 || generating}
              className="mt-4 rounded-lg bg-[#00356b] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
            >
              {generating ? "Generating…" : `Generate ${selectedIds.size} emails`}
            </button>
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
