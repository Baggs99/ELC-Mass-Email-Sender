"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { LEAD_CATEGORIES, LEAD_STATUS_LABELS } from "@/lib/leadFinder";

export default function LeadEditPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [lead, setLead] = useState<{
    id: string;
    name: string;
    title: string | null;
    organization: string | null;
    category: string | null;
    region: string | null;
    whyFit: string | null;
    email: string | null;
    linkedInUrl: string | null;
    notes: string | null;
    source: string | null;
    status: string;
    isGroupLeader: boolean;
    suggestedSessionId: string | null;
    suggestedSession: { title: string } | null;
  } | null>(null);
  const [sessions, setSessions] = useState<{ id: string; title: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(`/api/leads/${id}`).then((r) => r.json()),
      fetch("/api/sessions").then((r) => r.json()),
    ]).then(([l, s]) => {
      setLead(l);
      setSessions(s);
      setLoading(false);
    });
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!lead) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: lead.name,
          title: lead.title,
          organization: lead.organization,
          category: lead.category,
          region: lead.region,
          whyFit: lead.whyFit,
          email: lead.email,
          linkedInUrl: lead.linkedInUrl,
          notes: lead.notes,
          source: lead.source,
          status: lead.status,
          isGroupLeader: lead.isGroupLeader,
          suggestedSessionId: lead.suggestedSessionId,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      router.push("/leads");
    } catch {
      alert("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-slate-500">Loading…</div>;
  if (!lead) return <div>Lead not found</div>;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Edit lead</h1>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Name</label>
          <input
            value={lead.name}
            onChange={(e) => setLead((p) => (p ? { ...p, name: e.target.value } : null))}
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Title</label>
          <input
            value={lead.title ?? ""}
            onChange={(e) => setLead((p) => (p ? { ...p, title: e.target.value || null } : null))}
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Organization</label>
          <input
            value={lead.organization ?? ""}
            onChange={(e) => setLead((p) => (p ? { ...p, organization: e.target.value || null } : null))}
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Category</label>
          <select
            value={lead.category ?? ""}
            onChange={(e) => setLead((p) => (p ? { ...p, category: e.target.value || null } : null))}
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          >
            <option value="">—</option>
            {LEAD_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Region</label>
          <input
            value={lead.region ?? ""}
            onChange={(e) => setLead((p) => (p ? { ...p, region: e.target.value || null } : null))}
            placeholder="e.g. Massachusetts, New England"
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Why this person fits</label>
          <textarea
            value={lead.whyFit ?? ""}
            onChange={(e) => setLead((p) => (p ? { ...p, whyFit: e.target.value || null } : null))}
            rows={2}
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Email</label>
          <input
            type="email"
            value={lead.email ?? ""}
            onChange={(e) => setLead((p) => (p ? { ...p, email: e.target.value || null } : null))}
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">LinkedIn URL</label>
          <input
            type="url"
            value={lead.linkedInUrl ?? ""}
            onChange={(e) => setLead((p) => (p ? { ...p, linkedInUrl: e.target.value || null } : null))}
            placeholder="https://linkedin.com/in/..."
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Notes</label>
          <textarea
            value={lead.notes ?? ""}
            onChange={(e) => setLead((p) => (p ? { ...p, notes: e.target.value || null } : null))}
            rows={3}
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Source</label>
          <input
            value={lead.source ?? ""}
            onChange={(e) => setLead((p) => (p ? { ...p, source: e.target.value || null } : null))}
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Relevant session</label>
          <select
            value={lead.suggestedSessionId ?? ""}
            onChange={(e) =>
              setLead((p) =>
                p ? { ...p, suggestedSessionId: e.target.value || null } : null
              )
            }
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          >
            <option value="">—</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Status</label>
          <select
            value={lead.status}
            onChange={(e) => setLead((p) => (p ? { ...p, status: e.target.value } : null))}
            className="w-full rounded-lg border border-slate-300 px-4 py-2"
          >
            {Object.entries(LEAD_STATUS_LABELS).map(([v, lbl]) => (
              <option key={v} value={v}>
                {lbl}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={lead.isGroupLeader}
            onChange={(e) =>
              setLead((p) => (p ? { ...p, isGroupLeader: e.target.checked } : null))
            }
          />
          <span className="text-sm">Group leader</span>
        </label>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#00356b] px-4 py-2 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <Link
            href="/leads"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          {lead.email && (
            <Link
              href={`/leads/${id}/convert`}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Add to contacts
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}
