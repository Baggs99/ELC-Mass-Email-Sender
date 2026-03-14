"use client";

import { useState, useRef } from "react";
import Link from "next/link";

interface NormalizedRow {
  externalLeadId: string | null;
  sourceList: string | null;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  emailPrimary: string | null;
  emailSecondary: string | null;
  organization: string | null;
  needsManualReview: boolean;
  registeredForElc2026: boolean;
  suppressOutreach: boolean;
  outreachStatus: string | null;
  contactClass: string | null;
  suggestedAudienceSegment: string | null;
}

interface PreviewSummary {
  totalRows: number;
  needsManualReviewCount: number;
  registeredCount: number;
  missingPrimaryEmailCount: number;
  hasSecondaryEmailCount: number;
  suppressedCount: number;
  outreachEligibleCount: number;
}

export default function CombinedLeadImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ rows: NormalizedRow[]; summary: PreviewSummary } | null>(null);
  const [importResult, setImportResult] = useState<{
    imported: number;
    skipped: number;
    summary: {
      needsManualReviewCount: number;
      registeredCount: number;
      missingPrimaryEmailCount: number;
      hasSecondaryEmailCount: number;
      suppressedCount: number;
    };
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handlePreview() {
    if (!file) return;
    setLoading(true);
    setError(null);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/import/combined-lead/preview", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Preview failed");
      setPreview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preview failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/import/combined-lead", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      setImportResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Combined Lead Import (Registrant Suppression)</h1>
        <p className="mt-1 text-slate-600">
          Import the ELC combined lead file (CSV or XLSX). Already-registered attendees are excluded from outreach by default.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">File (CSV or XLSX)</label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setFile(f ?? null);
                setPreview(null);
                setImportResult(null);
                setError(null);
              }}
              className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-medium"
            />
            {file && (
              <p className="mt-2 text-sm text-slate-600">
                Selected: {file.name}
              </p>
            )}
          </div>
          {error && (
            <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handlePreview}
              disabled={!file || loading}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? "Loading…" : "Preview"}
            </button>
            {preview && (
              <button
                type="button"
                onClick={handleImport}
                disabled={!file || loading}
                className="rounded-lg bg-[#00356b] px-4 py-2 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
              >
                {loading ? "Importing…" : "Confirm import"}
              </button>
            )}
          </div>
        </div>
      </div>

      {preview && (
        <>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Preview summary</h2>
            <ul className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
              <li>Total rows: <strong>{preview.summary.totalRows}</strong></li>
              <li>Flagged for review: <strong>{preview.summary.needsManualReviewCount}</strong></li>
              <li>Already registered: <strong>{preview.summary.registeredCount}</strong></li>
              <li>Missing primary email: <strong>{preview.summary.missingPrimaryEmailCount}</strong></li>
              <li>With secondary email: <strong>{preview.summary.hasSecondaryEmailCount}</strong></li>
              <li>Suppressed (no outreach): <strong>{preview.summary.suppressedCount}</strong></li>
              <li>Outreach eligible: <strong>{preview.summary.outreachEligibleCount}</strong></li>
            </ul>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <h2 className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700">
              Rows (first 100) — yellow = needs review, blue = already registered
            </h2>
            <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-slate-700">Name</th>
                    <th className="px-3 py-2 text-left font-medium text-slate-700">Email</th>
                    <th className="px-3 py-2 text-left font-medium text-slate-700">Organization</th>
                    <th className="px-3 py-2 text-left font-medium text-slate-700">Source</th>
                    <th className="px-3 py-2 text-left font-medium text-slate-700">Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.slice(0, 100).map((row, idx) => (
                    <tr
                      key={row.externalLeadId ?? idx}
                      className={`border-b border-slate-100 ${
                        row.needsManualReview && row.registeredForElc2026
                          ? "bg-amber-100"
                          : row.needsManualReview
                            ? "bg-amber-50"
                            : row.registeredForElc2026
                              ? "bg-sky-50"
                              : ""
                      }`}
                    >
                      <td className="px-3 py-2">
                        {row.fullName || [row.firstName, row.lastName].filter(Boolean).join(" ") || row.organization || "—"}
                      </td>
                      <td className="px-3 py-2">{row.emailPrimary || row.emailSecondary || "—"}</td>
                      <td className="px-3 py-2">{row.organization ?? "—"}</td>
                      <td className="px-3 py-2">{row.sourceList ?? "—"}</td>
                      <td className="px-3 py-2">
                        {row.needsManualReview && <span className="rounded bg-amber-200 px-1.5 py-0.5 text-xs">Review</span>}
                        {row.registeredForElc2026 && <span className="ml-1 rounded bg-sky-200 px-1.5 py-0.5 text-xs">Registered</span>}
                        {row.suppressOutreach && !row.registeredForElc2026 && <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 text-xs">Suppress</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.rows.length > 100 && (
              <p className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
                Showing first 100 of {preview.rows.length} rows.
              </p>
            )}
          </div>
        </>
      )}

      {importResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <h2 className="text-lg font-semibold text-emerald-900">Import complete</h2>
          <ul className="mt-2 space-y-1 text-sm text-emerald-800">
            <li>Imported: <strong>{importResult.imported}</strong></li>
            <li>Skipped: <strong>{importResult.skipped}</strong></li>
            <li>Flagged for review: <strong>{importResult.summary.needsManualReviewCount}</strong></li>
            <li>Missing primary email: <strong>{importResult.summary.missingPrimaryEmailCount}</strong></li>
            <li>With secondary email: <strong>{importResult.summary.hasSecondaryEmailCount}</strong></li>
            <li>Suppressed (already registered): <strong>{importResult.summary.suppressedCount}</strong></li>
          </ul>
          <Link
            href="/contacts?outreachEligible=true"
            className="mt-4 inline-block rounded-lg bg-[#00356b] px-4 py-2 text-sm font-medium text-white hover:bg-[#286dc0]"
          >
            View outreach-eligible contacts →
          </Link>
        </div>
      )}

      <div className="flex gap-4">
        <Link href="/upload" className="text-sm font-medium text-[#00356b] hover:underline">
          ← Back to Upload
        </Link>
        <Link href="/contacts" className="text-sm font-medium text-[#00356b] hover:underline">
          View all contacts →
        </Link>
      </div>
    </div>
  );
}
