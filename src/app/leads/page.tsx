"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  LEAD_CATEGORIES,
  LEAD_STATUS_LABELS,
  scoreToTier,
} from "@/lib/leadFinder";

interface Lead {
  id: string;
  name: string;
  title: string | null;
  organization: string | null;
  category: string | null;
  region: string | null;
  whyFit: string | null;
  leadType: string;
  suggestedOutreachType: string | null;
  isGroupLeader: boolean;
  relevanceScore: number | null;
  email: string | null;
  linkedInUrl: string | null;
  notes: string | null;
  status: string;
  source: string | null;
  suggestedSession: { id: string; title: string } | null;
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [sessions, setSessions] = useState<{ id: string; title: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"discover" | "review">("discover");

  // Discovery state
  const [discoverType, setDiscoverType] = useState<"universities" | "organizations" | "people">("universities");
  const [discoverCategory, setDiscoverCategory] = useState<string>(LEAD_CATEGORIES[0].id);
  const [discoverInput, setDiscoverInput] = useState("");
  const [discoverLimit, setDiscoverLimit] = useState(10);
  const [discovering, setDiscovering] = useState(false);

  // Review state
  const [filterStatus, setFilterStatus] = useState("");
  const [filterType, setFilterType] = useState("");
  const [convertModalId, setConvertModalId] = useState<string | null>(null);
  const [convertEmail, setConvertEmail] = useState("");

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filterStatus) params.set("status", filterStatus);
    if (filterType) params.set("leadType", filterType);
    fetch(`/api/leads?${params}`)
      .then((r) => r.json())
      .then(setLeads)
      .finally(() => setLoading(false));
    fetch("/api/sessions").then((r) => r.json()).then(setSessions);
  }, [filterStatus, filterType]);

  async function handleDiscover() {
    setDiscovering(true);
    try {
      if (discoverType === "universities") {
        const res = await fetch("/api/leads/discover-universities", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category: discoverCategory, limit: discoverLimit }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed");
        setLeads((prev) => [...(data.institutions || []), ...prev]);
      } else if (discoverType === "organizations") {
        const res = await fetch("/api/leads/discover-organizations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category: discoverCategory, limit: discoverLimit }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed");
        setLeads((prev) => [...(data.organizations || []), ...prev]);
      } else {
        if (!discoverInput.trim()) {
          alert("Enter an institution or organization name");
          return;
        }
        const res = await fetch("/api/leads/suggest-people", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            institutionOrOrg: discoverInput.trim(),
            category: discoverCategory,
            limit: discoverLimit,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed");
        setLeads((prev) => [...(data.people || []), ...prev]);
      }
      setActiveTab("review");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Discovery failed");
    } finally {
      setDiscovering(false);
    }
  }

  async function handleUpdateStatus(id: string, status: string) {
    await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this lead?")) return;
    await fetch(`/api/leads/${id}`, { method: "DELETE" });
    setLeads((prev) => prev.filter((l) => l.id !== id));
  }

  async function handleConvert() {
    if (!convertModalId || !convertEmail.trim()) return;
    try {
      const res = await fetch(`/api/leads/${convertModalId}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: convertEmail.trim() }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed");
      }
      setLeads((prev) =>
        prev.map((l) =>
          l.id === convertModalId ? { ...l, status: "added_to_contacts" } : l
        )
      );
      setConvertModalId(null);
      setConvertEmail("");
      window.location.href = "/contacts";
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to add contact");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lead Finder</h1>
        <p className="mt-1 text-slate-600">
          Discover 200–500 relevant potential attendees in New England. Universities, organizations, and person targets.
        </p>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("discover")}
          className={`border-b-2 px-4 py-2 text-sm font-medium ${
            activeTab === "discover"
              ? "border-[#00356b] text-[#00356b]"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          Discover
        </button>
        <button
          onClick={() => setActiveTab("review")}
          className={`border-b-2 px-4 py-2 text-sm font-medium ${
            activeTab === "review"
              ? "border-[#00356b] text-[#00356b]"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          Review ({leads.length})
        </button>
      </div>

      {activeTab === "discover" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">AI-assisted discovery</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Discovery type
              </label>
              <select
                value={discoverType}
                onChange={(e) =>
                  setDiscoverType(e.target.value as "universities" | "organizations" | "people")
                }
                className="rounded-lg border border-slate-300 px-4 py-2"
              >
                <option value="universities">Universities</option>
                <option value="organizations">Organizations</option>
                <option value="people">Person targets (for institution/org)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Category / session match
              </label>
              <select
                value={discoverCategory}
                onChange={(e) => setDiscoverCategory(e.target.value)}
                className="rounded-lg border border-slate-300 px-4 py-2"
              >
                {LEAD_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            {discoverType === "people" && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Institution or organization
                </label>
                <input
                  type="text"
                  value={discoverInput}
                  onChange={(e) => setDiscoverInput(e.target.value)}
                  placeholder="e.g. Harvard, EdTrust, Boston University"
                  className="w-full rounded-lg border border-slate-300 px-4 py-2"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Limit
              </label>
              <select
                value={discoverLimit}
                onChange={(e) => setDiscoverLimit(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-4 py-2"
              >
                {[5, 10, 15, 20, 50].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={handleDiscover}
              disabled={discovering || (discoverType === "people" && !discoverInput.trim())}
              className="rounded-lg bg-[#00356b] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
            >
              {discovering ? "Discovering…" : "Generate"}
            </button>
          </div>
        </div>
      )}

      {activeTab === "review" && (
        <>
          <div className="flex flex-wrap gap-4 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <label className="mb-1 block text-xs text-slate-500">Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="">All</option>
                {Object.entries(LEAD_STATUS_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">Type</label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="rounded border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="">All</option>
                <option value="institution">Institutions</option>
                <option value="organization">Organizations</option>
                <option value="person">People</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-slate-500">Loading…</div>
          ) : leads.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-500">
              No leads yet. Use the Discover tab to generate universities, organizations, or person targets.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Name</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Type</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Organization</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Category</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Score</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.map((l) => (
                      <tr key={l.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-medium">{l.name}</p>
                          {l.title && (
                            <p className="text-xs text-slate-500">{l.title}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded px-2 py-0.5 text-xs ${
                              l.leadType === "person"
                                ? "bg-blue-100 text-blue-800"
                                : l.leadType === "organization"
                                ? "bg-green-100 text-green-800"
                                : "bg-purple-100 text-purple-800"
                            }`}
                          >
                            {l.leadType}
                          </span>
                          {l.isGroupLeader && (
                            <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">
                              Group
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{l.organization ?? "—"}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {LEAD_CATEGORIES.find((c) => c.id === l.category)?.label ?? l.category ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          {l.relevanceScore != null ? (
                            <span
                              className={`rounded px-2 py-0.5 text-xs ${
                                scoreToTier(l.relevanceScore) === "high"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : scoreToTier(l.relevanceScore) === "moderate"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {scoreToTier(l.relevanceScore)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={l.status}
                            onChange={(e) => handleUpdateStatus(l.id, e.target.value)}
                            className="rounded border border-slate-200 px-2 py-1 text-xs"
                          >
                            {Object.entries(LEAD_STATUS_LABELS).map(([v, lbl]) => (
                              <option key={v} value={v}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <Link
                              href={`/leads/${l.id}/edit`}
                              className="text-[#00356b] hover:underline"
                            >
                              Edit
                            </Link>
                            {l.status !== "added_to_contacts" && (
                              <button
                                onClick={() => {
                                  setConvertModalId(l.id);
                                  setConvertEmail(l.email ?? "");
                                }}
                                className="text-[#00356b] hover:underline"
                              >
                                Add to contacts
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(l.id)}
                              className="text-red-600 hover:underline"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {convertModalId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="font-semibold text-slate-900">Add to contacts</h3>
            <p className="mt-1 text-sm text-slate-600">Email required</p>
            <input
              type="email"
              value={convertEmail}
              onChange={(e) => setConvertEmail(e.target.value)}
              placeholder="email@example.com"
              className="mt-3 w-full rounded-lg border border-slate-300 px-4 py-2"
            />
            <div className="mt-4 flex gap-2">
              <button
                onClick={handleConvert}
                disabled={!convertEmail.trim()}
                className="rounded-lg bg-[#00356b] px-4 py-2 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
              >
                Add
              </button>
              <button
                onClick={() => {
                  setConvertModalId(null);
                  setConvertEmail("");
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
