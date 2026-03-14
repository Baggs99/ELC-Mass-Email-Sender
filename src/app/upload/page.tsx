"use client";

import { useState, useRef } from "react";
import Link from "next/link";

export default function UploadPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [suggestSessions, setSuggestSessions] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    created: number;
    skipped: number;
    total: number;
    fileCount: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append("files", file);
      }
      formData.append("suggestSessions", String(suggestSessions));
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setResult(data);
      setFiles([]);
      fileInputRef.current && (fileInputRef.current.value = "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Upload Contacts</h1>
        <p className="mt-1 text-slate-600">
          Import from CSV or Excel. We'll suggest relevant sessions for each contact.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-6">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={suggestSessions}
              onChange={(e) => setSuggestSessions(e.target.checked)}
            />
            <span className="text-sm">Auto-suggest relevant session per contact</span>
          </label>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              CSV or Excel files
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-medium"
            />
            {files.length > 0 && (
              <p className="mt-2 text-sm text-slate-600">
                {files.length} file{files.length !== 1 ? "s" : ""} selected: {files.map((f) => f.name).join(", ")}
              </p>
            )}
            <p className="mt-2 text-xs text-slate-500">
              Columns: First Name, Last Name, Email, Organization, Title, University,
              Department, LinkedIn URL, Contact Type, Region, Notes, Source, Group Leader
            </p>
          </div>
          {error && (
            <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>
          )}
          {result && (
            <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
              Imported {result.created} contacts
              {result.fileCount != null && result.fileCount > 0 && ` from ${result.fileCount} file${result.fileCount !== 1 ? "s" : ""}`}
              {result.skipped > 0 && ` (${result.skipped} skipped)`}
            </div>
          )}
          <button
            type="submit"
            disabled={files.length === 0 || loading}
            className="rounded-lg bg-[#00356b] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
          >
            {loading ? "Uploading…" : "Upload"}
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-900">Example CSV</h2>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-100 p-4 text-xs text-slate-800">
          {`First Name,Last Name,Email,Organization,Title,University,Group Leader,Notes
Jane,Doe,jane@university.edu,State University,Professor,State U,No,
John,Smith,john@nonprofit.org,Education Now,Director,,Yes,Bringing 5 attendees`}
        </pre>
        <a
          href="/sample-contacts.csv"
          download
          className="mt-2 block text-sm font-medium text-[#00356b] hover:underline"
        >
          Download sample CSV
        </a>
      </div>

      <div className="flex flex-wrap gap-4">
        <Link href="/upload/combined-lead" className="text-sm font-medium text-[#00356b] hover:underline">
          ELC combined lead import (with registrant suppression) →
        </Link>
        <Link href="/contacts" className="text-sm font-medium text-[#00356b] hover:underline">
          View contacts →
        </Link>
      </div>
    </div>
  );
}
