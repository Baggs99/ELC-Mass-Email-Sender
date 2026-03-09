"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface Lead {
  id: string;
  name: string;
  organization: string | null;
  whyFit: string | null;
  suggestedOutreachType: string | null;
  suggestedAngle: string | null;
  isGroupLeader: boolean;
  status: string;
  source: string;
  suggestedSession: { title: string } | null;
}

interface Segment {
  name: string;
  description: string;
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [loading, setLoading] = useState(true);
  const [suggestCategory, setSuggestCategory] = useState("");
  const [suggesting, setSuggesting] = useState(false);

  useEffect(() => {
    fetch("/api/leads")
      .then((r) => r.json())
      .then(setLeads)
      .finally(() => setLoading(false));
    fetch("/api/leads/suggest-segments")
      .then((r) => r.json())
      .then((d) => setSegments(d.segments || []));
  }, []);

  async function handleSuggest() {
    if (!suggestCategory.trim()) return;
    setSuggesting(true);
    try {
      const res = await fetch("/api/leads/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: suggestCategory.trim(), limit: 5 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setLeads((prev) => [...(data.suggested || []), ...prev]);
      setSuggestCategory("");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed");
    } finally {
      setSuggesting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lead Finder</h1>
        <p className="mt-1 text-slate-600">
          Discover likely attendees and group leaders. Import lists or generate suggestions.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Recommended segments</h2>
        <p className="mt-1 text-sm text-slate-600">
          Use these to guide manual research or AI suggestions
        </p>
        <ul className="mt-3 space-y-2">
          {segments.map((s) => (
            <li key={s.name} className="rounded-lg bg-slate-50 p-3 text-sm">
              <span className="font-medium text-slate-900">{s.name}</span>
              <p className="text-slate-600">{s.description}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Generate lead suggestions</h2>
        <p className="mt-1 text-sm text-slate-600">
          Describe a category (e.g. "education departments in New England")
        </p>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={suggestCategory}
            onChange={(e) => setSuggestCategory(e.target.value)}
            placeholder="e.g. edtech leaders in Boston"
            className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm"
          />
          <button
            onClick={handleSuggest}
            disabled={!suggestCategory.trim() || suggesting}
            className="rounded-lg bg-[#00356b] px-4 py-2 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
          >
            {suggesting ? "Generating…" : "Suggest"}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 font-semibold text-slate-900">
          Suggested leads ({leads.length})
        </h2>
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : leads.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            No leads yet. Use the form above to generate suggestions, or import a spreadsheet via{" "}
            <Link href="/upload" className="text-[#00356b] hover:underline">
              Upload
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {leads.map((l) => (
              <div
                key={l.id}
                className="flex items-start justify-between rounded-lg border border-slate-200 p-4"
              >
                <div>
                  <p className="font-medium">{l.name}</p>
                  <p className="text-sm text-slate-600">{l.organization ?? "—"}</p>
                  {l.whyFit && (
                    <p className="mt-1 text-sm text-slate-500">{l.whyFit}</p>
                  )}
                  <div className="mt-2 flex gap-2">
                    {l.suggestedSession && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">
                        {l.suggestedSession.title}
                      </span>
                    )}
                    {l.isGroupLeader && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                        Group leader
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <span className="text-xs text-slate-400">{l.status}</span>
                  <Link
                    href={`/leads/${l.id}/convert`}
                    className="rounded bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700 hover:bg-slate-200"
                  >
                    Add to contacts
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
