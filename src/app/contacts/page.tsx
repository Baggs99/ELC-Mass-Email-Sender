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
  ]);

  useEffect(() => {
    fetch("/api/sessions").then((r) => r.json()).then(setSessions);
    fetch("/api/tags").then((r) => r.json()).then(setTags);
  }, []);

  const orgs = [...new Set(contacts.map((c) => c.organization).filter(Boolean))];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Contacts</h1>
          <p className="mt-1 text-slate-600">
            {contacts.length} contact{contacts.length !== 1 ? "s" : ""}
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
        </div>
      </div>

      <div className="flex flex-wrap gap-4 rounded-xl border border-slate-200 bg-white p-4">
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
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-slate-500">Loading…</div>
        ) : contacts.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            No contacts yet.{" "}
            <Link href="/upload" className="text-[#00356b] hover:underline">
              Upload contacts
            </Link>{" "}
            or{" "}
            <Link href="/leads" className="text-[#00356b] hover:underline">
              find leads
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Name</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Email</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Organization</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Session</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => (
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
                    <td className="px-4 py-3">
                      <Link
                        href={`/studio?contact=${c.id}`}
                        className="text-[#00356b] hover:underline"
                      >
                        Message
                      </Link>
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
