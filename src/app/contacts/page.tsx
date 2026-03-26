"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { STATUS_LABELS } from "@/lib/constants";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  organization: string | null;
  title: string | null;
  outreachStatus: string;
  isGroupLeader: boolean;
  relevantSession: { title: string } | null;
  tags: { tag: { name: string } }[];
  registeredForElc2026?: boolean;
  suppressOutreach?: boolean;
  doNotContact?: boolean;
  needsManualReview?: boolean;
  sourceList?: string | null;
  contactClass?: string | null;
  inferredFirstName?: string | null;
  inferredLastName?: string | null;
  personalizationConfidence?: number | null;
}

function ContactsContent() {
  const searchParams = useSearchParams();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<{ id: string; title: string }[]>([]);
  const [tags, setTags] = useState<{ id: string; name: string }[]>([]);
  const [filterOrg, setFilterOrg] = useState("");
  const [filterStatus, setFilterStatus] = useState(
    searchParams.get("status") ?? ""
  );
  const [filterTag, setFilterTag] = useState("");
  const [filterSession, setFilterSession] = useState("");
  const [filterGroupLeader, setFilterGroupLeader] = useState(
    searchParams.get("isGroupLeader") ?? ""
  );
  const [filterOutreachEligible, setFilterOutreachEligible] = useState(
    searchParams.get("outreachEligible") === "true" ? "true" : ""
  );
  const [filterNeedsReview, setFilterNeedsReview] = useState("");
  const [filterRegistered, setFilterRegistered] = useState("");
  const [filterSuppress, setFilterSuppress] = useState("");
  const [filterDoNotContact, setFilterDoNotContact] = useState("");
  const [filterLowConfidence, setFilterLowConfidence] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [researching, setResearching] = useState(false);
  const [researchProgress, setResearchProgress] = useState<{
    current: number;
    total: number;
    currentName: string;
  } | null>(null);
  const [researchResult, setResearchResult] = useState<{
    total: number;
    succeeded: number;
    failed: number;
  } | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [regenerateProgress, setRegenerateProgress] = useState<{
    current: number;
    total: number;
    currentName: string;
  } | null>(null);
  const [regenerateResult, setRegenerateResult] = useState<{
    total: number;
    succeeded: number;
    failed: number;
  } | null>(null);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [deduplicating, setDeduplicating] = useState(false);
  const [deduplicateResult, setDeduplicateResult] = useState<{
    merged: number;
    removed: number;
    message: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filterOrg) params.set("organization", filterOrg);
    if (filterStatus) params.set("status", filterStatus);
    if (filterTag) params.set("tag", filterTag);
    if (filterSession) params.set("sessionId", filterSession);
    if (filterGroupLeader) params.set("isGroupLeader", filterGroupLeader);
    if (filterOutreachEligible === "true") params.set("outreachEligible", "true");
    if (filterNeedsReview) params.set("needsManualReview", filterNeedsReview);
    if (filterRegistered) params.set("registeredForElc2026", filterRegistered);
    if (filterSuppress) params.set("suppressOutreach", filterSuppress);
    if (filterDoNotContact) params.set("doNotContact", filterDoNotContact);
    fetch(`/api/contacts?${params}`)
      .then((r) => r.json())
      .then(setContacts)
      .finally(() => setLoading(false));
  }, [
    filterOrg,
    filterStatus,
    filterTag,
    filterSession,
    filterGroupLeader,
    filterOutreachEligible,
    filterNeedsReview,
    filterRegistered,
    filterSuppress,
    filterDoNotContact,
    refreshCounter,
  ]);

  useEffect(() => {
    fetch("/api/sessions").then((r) => r.json()).then(setSessions);
    fetch("/api/tags").then((r) => r.json()).then(setTags);
  }, []);

  const orgs = [...new Set(contacts.map((c) => c.organization).filter(Boolean))];

  const searchLower = searchQuery.trim().toLowerCase();
  let filteredContacts =
    searchLower === ""
      ? contacts
      : contacts.filter((c) => {
          const name = `${c.firstName} ${c.lastName}`.toLowerCase();
          const email = (c.email ?? "").toLowerCase();
          const org = (c.organization ?? "").toLowerCase();
          return (
            name.includes(searchLower) ||
            email.includes(searchLower) ||
            org.includes(searchLower)
          );
        });

  if (filterLowConfidence === "yes") {
    filteredContacts = filteredContacts.filter(
      (c) =>
        c.outreachStatus === "drafted" &&
        (c.personalizationConfidence == null || c.personalizationConfidence < 0.55)
    );
  }

  async function handleResearchAllDraftedMissingPersonalization() {
    setResearching(true);
    setResearchProgress(null);
    setResearchResult(null);
    try {
      const res = await fetch("/api/batch-research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Batch research failed");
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
              setResearchResult({
                total: data.total,
                succeeded: data.succeeded,
                failed: data.failed,
              });
              setRefreshCounter((c) => c + 1);
            } else {
              setResearchProgress({
                current: data.current,
                total: data.total,
                currentName: data.currentName ?? "",
              });
            }
          } catch {
            /* skip */
          }
        }
      }
    } catch (err) {
      setResearchResult({ total: 0, succeeded: 0, failed: 1 });
    } finally {
      setResearching(false);
      setResearchProgress(null);
    }
  }

  async function handleRegenerateAllDrafted() {
    setRegenerating(true);
    setRegenerateProgress(null);
    setRegenerateResult(null);
    try {
      const idsRes = await fetch("/api/contacts/drafted-ids");
      if (!idsRes.ok) throw new Error("Failed to fetch drafted contacts");
      const { contactIds } = await idsRes.json();
      if (!Array.isArray(contactIds) || contactIds.length === 0) {
        setRegenerateResult({ total: 0, succeeded: 0, failed: 0 });
        setRegenerating(false);
        return;
      }
      const res = await fetch("/api/batch-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactIds,
          includeLinkedIn: true,
          templateType: "warm_professional",
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Regenerate failed");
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
              setRegenerateResult({
                total: data.total,
                succeeded: data.succeeded,
                failed: data.failed,
              });
              setRefreshCounter((c) => c + 1);
            } else {
              setRegenerateProgress({
                current: data.current,
                total: data.total,
                currentName: data.currentName ?? "",
              });
            }
          } catch {
            /* skip */
          }
        }
      }
    } catch (err) {
      setRegenerateResult({
        total: 0,
        succeeded: 0,
        failed: 1,
      });
    } finally {
      setRegenerating(false);
      setRegenerateProgress(null);
    }
  }

  async function handleDeduplicate() {
    setDeduplicating(true);
    setDeduplicateResult(null);
    try {
      const res = await fetch("/api/contacts/deduplicate", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Deduplication failed");
      setDeduplicateResult(data);
      if (data.removed > 0) setRefreshCounter((c) => c + 1);
    } catch (err) {
      setDeduplicateResult({
        merged: 0,
        removed: 0,
        message: err instanceof Error ? err.message : "Deduplication failed",
      });
    } finally {
      setDeduplicating(false);
    }
  }

  async function handleDownloadEml(contact: Contact) {
    setDownloadingId(contact.id);
    try {
      const res = await fetch(`/api/export/eml/contact/${contact.id}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "No drafted email for this contact");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ELC_Invite_${contact.lastName}_${contact.firstName}.eml`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Contacts</h1>
          <p className="mt-1 text-slate-600">
            {searchQuery.trim()
              ? `${filteredContacts.length} of ${contacts.length} contact${contacts.length !== 1 ? "s" : ""}`
              : `${contacts.length} contact${contacts.length !== 1 ? "s" : ""}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/contacts?outreachEligible=true"
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
          >
            Outreach Eligible
          </Link>
          <a
            href="/api/export"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Export CSV
          </a>
          <Link
            href="/upload"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Upload
          </Link>
          <Link
            href="/studio"
            className="rounded-lg bg-[#00356b] px-4 py-2 text-sm font-medium text-white hover:bg-[#286dc0]"
          >
            Message Studio
          </Link>
          <button
            type="button"
            onClick={handleResearchAllDraftedMissingPersonalization}
            disabled={researching}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {researching ? "Researching…" : "Research all drafted (missing personalization)"}
          </button>
          <button
            type="button"
            onClick={handleRegenerateAllDrafted}
            disabled={regenerating}
            className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
          >
            {regenerating ? "Regenerating…" : "Regenerate all drafted emails"}
          </button>
          <button
            type="button"
            onClick={handleDeduplicate}
            disabled={deduplicating}
            className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-800 hover:bg-rose-100 disabled:opacity-50"
          >
            {deduplicating ? "Deduplicating…" : "Deduplicate contacts"}
          </button>
        </div>
      </div>

      {researching && researchProgress && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">
              Researching {researchProgress.current} of {researchProgress.total}…
            </span>
            <span className="truncate max-w-[200px] text-slate-500" title={researchProgress.currentName}>
              {researchProgress.currentName}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-[#00356b] transition-all duration-300"
              style={{ width: `${(researchProgress.current / researchProgress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {researchResult && !researching && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="font-medium text-slate-800">Batch research complete</p>
          <p className="mt-1 text-sm text-slate-600">
            Succeeded: {researchResult.succeeded} | Failed: {researchResult.failed}
            {researchResult.total === 0 && " (no drafted contacts missing personalization)"}
          </p>
        </div>
      )}

      {regenerating && regenerateProgress && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">
              Regenerating {regenerateProgress.current} of {regenerateProgress.total}…
            </span>
            <span className="truncate text-slate-500 max-w-[200px]" title={regenerateProgress.currentName}>
              {regenerateProgress.currentName}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-amber-500 transition-all duration-300"
              style={{ width: `${(regenerateProgress.current / regenerateProgress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {regenerateResult && !regenerating && (
        <div
          className={`rounded-xl border p-4 ${
            regenerateResult.failed > 0 ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"
          }`}
        >
          {regenerateResult.total === 0 ? (
            <p className="text-sm text-slate-600">No drafted emails to regenerate.</p>
          ) : (
            <>
              <p className="font-medium">Regenerate complete</p>
              <p className="mt-1 text-sm">
                Succeeded: {regenerateResult.succeeded} | Failed: {regenerateResult.failed}
              </p>
            </>
          )}
        </div>
      )}

      {deduplicateResult && !deduplicating && (
        <div
          className={`rounded-xl border p-4 ${
            deduplicateResult.removed > 0
              ? "border-emerald-200 bg-emerald-50"
              : "border-slate-200 bg-white"
          }`}
        >
          <p className="font-medium text-slate-800">
            {deduplicateResult.removed > 0 ? "Deduplication complete" : "No duplicates found"}
          </p>
          <p className="mt-1 text-sm text-slate-600">{deduplicateResult.message}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="w-full min-w-[200px] max-w-sm">
          <label className="mb-1 block text-xs font-medium text-slate-500">Search</label>
          <input
            type="search"
            placeholder="Name, email, or organization…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400"
          />
        </div>
        <FilterSelect
          label="Organization"
          value={filterOrg}
          onChange={setFilterOrg}
          options={orgs.map((o) => ({ value: o ?? "", label: o ?? "" }))}
          allLabel="All"
        />
        <FilterSelect
          label="Status"
          value={filterStatus}
          onChange={setFilterStatus}
          options={Object.entries(STATUS_LABELS).map(([v, l]) => ({ value: v, label: l }))}
          allLabel="All"
        />
        <FilterSelect
          label="Tag"
          value={filterTag}
          onChange={setFilterTag}
          options={tags.map((t) => ({ value: t.name, label: t.name }))}
          allLabel="All"
        />
        <FilterSelect
          label="Session"
          value={filterSession}
          onChange={setFilterSession}
          options={sessions.map((s) => ({ value: s.id, label: s.title }))}
          allLabel="All"
        />
        <FilterSelect
          label="Group leader"
          value={filterGroupLeader}
          onChange={setFilterGroupLeader}
          options={[
            { value: "", label: "All" },
            { value: "true", label: "Yes" },
            { value: "false", label: "No" },
          ]}
          allLabel=""
        />
        <FilterSelect
          label="View"
          value={filterOutreachEligible}
          onChange={setFilterOutreachEligible}
          options={[
            { value: "", label: "All contacts" },
            { value: "true", label: "Outreach eligible only" },
          ]}
          allLabel=""
        />
        <FilterSelect
          label="Needs review"
          value={filterNeedsReview}
          onChange={setFilterNeedsReview}
          options={[
            { value: "", label: "All" },
            { value: "true", label: "Yes" },
            { value: "false", label: "No" },
          ]}
          allLabel=""
        />
        <FilterSelect
          label="Registered ELC 2026"
          value={filterRegistered}
          onChange={setFilterRegistered}
          options={[
            { value: "", label: "All" },
            { value: "true", label: "Yes" },
            { value: "false", label: "No" },
          ]}
          allLabel=""
        />
        <FilterSelect
          label="Suppress outreach"
          value={filterSuppress}
          onChange={setFilterSuppress}
          options={[
            { value: "", label: "All" },
            { value: "true", label: "Yes" },
            { value: "false", label: "No" },
          ]}
          allLabel=""
        />
        <FilterSelect
          label="Do not contact"
          value={filterDoNotContact}
          onChange={setFilterDoNotContact}
          options={[
            { value: "", label: "All" },
            { value: "true", label: "Yes" },
            { value: "false", label: "No" },
          ]}
          allLabel=""
        />
        <FilterSelect
          label="Low confidence (drafted)"
          value={filterLowConfidence}
          onChange={setFilterLowConfidence}
          options={[
            { value: "", label: "All" },
            { value: "yes", label: "Yes (review queue)" },
          ]}
          allLabel=""
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-slate-500">Loading…</div>
        ) : filteredContacts.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            {contacts.length === 0 ? (
              <>
                No contacts yet.{" "}
                <Link href="/upload" className="text-[#00356b] hover:underline">
                  Upload contacts
                </Link>{" "}
                or{" "}
                <Link href="/leads" className="text-[#00356b] hover:underline">
                  find leads
                </Link>
              </>
            ) : (
              <>No contacts match &quot;{searchQuery}&quot;.</>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Name</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Email</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Organization</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Resolved</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Session</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
                  <th className="px-4 py-3 text-right font-medium text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredContacts.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">
                      {c.firstName} {c.lastName}
                      {c.isGroupLeader && (
                        <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">
                          Group
                        </span>
                      )}
                      {(c.registeredForElc2026 || c.outreachStatus === "Registered - Suppress") && (
                        <span className="ml-1 rounded bg-sky-200 px-1.5 py-0.5 text-xs text-sky-900">
                          Registered – Suppress
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{c.email}</td>
                    <td className="px-4 py-3 text-slate-600">{c.organization ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {c.inferredFirstName || c.inferredLastName
                        ? [c.inferredFirstName, c.inferredLastName].filter(Boolean).join(" ")
                        : "—"}
                      {c.personalizationConfidence != null && (
                        <span className="ml-1 text-xs text-slate-400">
                          ({Math.round(c.personalizationConfidence * 100)}%)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {c.relevantSession?.title ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={c.outreachStatus}
                        onChange={async (e) => {
                          const v = e.target.value;
                          await fetch(`/api/contacts/${c.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ outreachStatus: v }),
                          });
                          setContacts((prev) =>
                            prev.map((x) =>
                              x.id === c.id ? { ...x, outreachStatus: v } : x
                            )
                          );
                        }}
                        className="rounded border border-slate-200 px-2 py-1 text-xs"
                      >
                        {Object.entries(STATUS_LABELS).map(([val, lbl]) => (
                          <option key={val} value={val}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadEml(c)}
                          disabled={downloadingId === c.id}
                          className="text-sm font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
                        >
                          {downloadingId === c.id ? "…" : "Download .eml"}
                        </button>
                        <Link
                          href={`/studio?contact=${c.id}`}
                          className="text-sm font-medium text-[#00356b] hover:underline"
                        >
                          Message
                        </Link>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  allLabel: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-500">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded border border-slate-300 px-3 py-1.5 text-sm"
      >
        <option value="">{allLabel || "All"}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function ContactsPage() {
  return (
    <Suspense fallback={<div className="text-slate-500">Loading…</div>}>
      <ContactsContent />
    </Suspense>
  );
}
