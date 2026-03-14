"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  outreachStatus: string;
}

interface Message {
  id: string;
  contactId: string;
  subject: string | null;
  body: string | null;
  status: string;
}

export default function OutlookQueuePage() {
  const [drafted, setDrafted] = useState<(Contact & { message?: Message })[]>([]);
  const [sent, setSent] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/contacts?status=drafted").then((r) => r.json()),
      fetch("/api/contacts?status=sent").then((r) => r.json()),
    ]).then(([d, s]) => {
      setDrafted(d);
      setSent(s);
      setLoading(false);
    });
  }, []);

  async function handleExportDraftedEml() {
    if (drafted.length === 0) return;
    setExporting(true);
    try {
      const res = await fetch("/api/export/eml-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactIds: drafted.map((c) => c.id) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Export failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ELC_Outreach_EML_Batch_${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Outlook Queue</h1>
        <p className="mt-1 text-slate-600">
          Review drafted and sent messages. Export .eml files to open in Outlook and send manually.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">
            Drafted ({drafted.length})
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Contacts with generated emails ready to send
          </p>
          {loading ? (
            <div className="mt-4 text-slate-500">Loading…</div>
          ) : drafted.length === 0 ? (
            <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
              No drafted messages.{" "}
              <Link href="/studio" className="text-[#00356b] hover:underline">
                Generate messages
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-2 flex gap-2">
                <button
                  onClick={handleExportDraftedEml}
                  disabled={exporting}
                  className="rounded-lg bg-[#00356b] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
                >
                  {exporting ? "Exporting…" : "Export all as .eml (zip)"}
                </button>
              </div>
              <ul className="mt-4 space-y-2">
                {drafted.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 p-3"
                  >
                    <div>
                      <p className="font-medium">
                        {c.firstName} {c.lastName}
                      </p>
                      <p className="text-sm text-slate-600">{c.email}</p>
                    </div>
                    <Link
                      href={`/studio?contact=${c.id}`}
                      className="text-sm font-medium text-[#00356b] hover:underline"
                    >
                      Open in Studio
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">Sent ({sent.length})</h2>
          <p className="mt-1 text-sm text-slate-600">
            Contacts who have been sent outreach
          </p>
          {loading ? (
            <div className="mt-4 text-slate-500">Loading…</div>
          ) : sent.length === 0 ? (
            <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
              No sent messages yet.
            </div>
          ) : (
            <ul className="mt-4 space-y-2">
              {sent.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-3"
                >
                  <div>
                    <p className="font-medium">
                      {c.firstName} {c.lastName}
                    </p>
                    <p className="text-sm text-slate-600">{c.email}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Export options</h2>
        <p className="mt-1 text-sm text-slate-600">
          .eml files can be opened in Outlook and sent manually from your Yale account. No OAuth required.
        </p>
        <div className="mt-4 flex gap-2">
          <a
            href="/api/export?status=drafted"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Export drafted
          </a>
          <a
            href="/api/export?status=sent"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Export sent
          </a>
          <a
            href="/api/export"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Export all
          </a>
        </div>
      </div>
    </div>
  );
}
