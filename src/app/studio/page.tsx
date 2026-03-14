"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { MESSAGE_TEMPLATES } from "@/lib/constants";

interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  organization: string | null;
  isGroupLeader: boolean;
  relevantSession: { title: string } | null;
  relevantKeynote: { speakerName: string } | null;
}

interface Message {
  id: string;
  subject: string | null;
  body: string | null;
  channel: string;
}

function StudioContent() {
  const searchParams = useSearchParams();
  const preSelectId = searchParams.get("contact");

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(preSelectId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [outlookToken, setOutlookToken] = useState<string | null>(null);
  const [templateType, setTemplateType] = useState<string>("warm_professional");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [linkedIn, setLinkedIn] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (preSelectId) setSelectedId(preSelectId);
  }, [preSelectId]);

  useEffect(() => {
    fetch("/api/contacts")
      .then((r) => r.json())
      .then(setContacts);
  }, []);

  const selected = contacts.find((c) => c.id === selectedId);

  const fetchMessagesForContact = async (contactId: string) => {
    const msgs = await fetch(`/api/messages?contactId=${contactId}`).then((r) => r.json());
    setMessages(msgs);
    const emailMsg = msgs.find((m: Message) => m.channel === "email");
    const liMsg = msgs.find((m: Message) => m.channel === "linkedin");
    setSubject(emailMsg?.subject ?? "");
    setBody(emailMsg?.body ?? "");
    setLinkedIn(liMsg?.body ?? "");
  };

  useEffect(() => {
    if (selectedId) {
      fetchMessagesForContact(selectedId);
    } else {
      setSubject("");
      setBody("");
      setLinkedIn("");
      setMessages([]);
    }
  }, [selectedId]);

  useEffect(() => {
    const token = searchParams.get("outlook_token");
    if (token) {
      setOutlookToken(token);
      typeof window !== "undefined" && sessionStorage.setItem("outlook_token", token);
    } else if (typeof window !== "undefined") {
      setOutlookToken(sessionStorage.getItem("outlook_token"));
    }
  }, [searchParams]);

  async function handleSuggestSession() {
    if (!selectedId) return;
    try {
      await fetch("/api/suggest-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactId: selectedId }),
      });
      const idx = contacts.findIndex((c) => c.id === selectedId);
      const res = await fetch(`/api/contacts/${selectedId}`);
      const updated = await res.json();
      setContacts((prev) => {
        const next = [...prev];
        if (idx >= 0) next[idx] = updated;
        return next;
      });
    } catch {
      setMessage({ type: "error", text: "Failed to suggest session" });
    }
  }

  async function handleGenerate() {
    if (!selectedId) return;
    setGenerating(true);
    setMessage(null);
    try {
      const res = await fetch("/api/generate-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: selectedId,
          includeLinkedIn: true,
          templateType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      setSubject(data.subjectLine ?? "");
      setBody(data.emailBody ?? "");
      setLinkedIn(data.linkedInMessage ?? "");
      await fetchMessagesForContact(selectedId);
      setMessage({ type: "success", text: "Message generated!" });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Generation failed",
      });
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!selectedId) return;
    const emailMsg = messages.find((m) => m.channel === "email");
    const liMsg = messages.find((m) => m.channel === "linkedin");
    setSaving(true);
    try {
      if (emailMsg) {
        await fetch(`/api/messages/${emailMsg.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subject, body }),
        });
      }
      if (liMsg) {
        await fetch(`/api/messages/${liMsg.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: linkedIn }),
        });
      }
      setMessage({ type: "success", text: "Saved" });
    } catch {
      setMessage({ type: "error", text: "Failed to save" });
    } finally {
      setSaving(false);
    }
  }

  async function handleOutlookDraft() {
    if (!selected || !body || !subject) return;
    const token = outlookToken ?? (typeof window !== "undefined" ? sessionStorage.getItem("outlook_token") : null);
    if (!token) {
      const res = await fetch("/api/outlook/auth");
      const data = await res.json();
      const authUrl = data.authUrl;
      if (!res.ok || !authUrl) {
        setMessage({
          type: "error",
          text: data.error || "Outlook is not configured. Add AZURE_CLIENT_ID and AZURE_CLIENT_SECRET to .env",
        });
        return;
      }
      window.location.href = authUrl;
      return;
    }
    try {
      const res = await fetch("/api/outlook/create-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: token,
          to: selected.email,
          subject,
          body,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      await fetch(`/api/contacts/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outreachStatus: "sent", lastContactedAt: new Date().toISOString() }),
      });
      setMessage({ type: "success", text: "Draft created in Outlook!" });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed",
      });
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setMessage({ type: "success", text: "Copied" });
  };

  async function handleDownloadEml() {
    if (!selected || !subject || !body) return;
    const emailMsg = messages.find((m) => m.channel === "email");
    try {
      const res = await fetch("/api/export/eml", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: selected.email,
          subject,
          body,
          format: "text",
          messageId: emailMsg?.id,
          markExported: !!emailMsg?.id,
        }),
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ELC_Invite_${selected.lastName}_${selected.firstName}.eml`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage({ type: "success", text: "Downloaded .eml — open in Outlook to send" });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Download failed",
      });
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Message Studio</h1>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-3 font-medium text-slate-900">Select contact</h2>
          <select
            value={selectedId ?? ""}
            onChange={(e) => setSelectedId(e.target.value || null)}
            className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
          >
            <option value="">Choose...</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.firstName} {c.lastName} — {c.email}
              </option>
            ))}
          </select>
          {selected && (
            <div className="mt-3 space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
              <p>{selected.organization ?? "—"}</p>
              {selected.relevantSession && (
                <p className="text-slate-600">Session: {selected.relevantSession.title}</p>
              )}
              {selected.relevantKeynote && (
                <p className="text-slate-600">Keynote: {selected.relevantKeynote.speakerName}</p>
              )}
              <button
                onClick={handleSuggestSession}
                className="text-xs text-[#00356b] hover:underline"
              >
                Suggest session
              </button>
            </div>
          )}
          <div className="mt-4">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Template
            </label>
            <select
              value={templateType}
              onChange={(e) => setTemplateType(e.target.value)}
              className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
            >
              {Object.entries(MESSAGE_TEMPLATES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={handleGenerate}
            disabled={!selectedId || generating}
            className="mt-4 w-full rounded-lg bg-[#00356b] py-2 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
          >
            {generating ? "Generating…" : "Generate"}
          </button>
        </div>

        <div className="space-y-4 lg:col-span-2">
          {message && (
            <div
              className={`rounded-lg p-4 text-sm ${
                message.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
              }`}
            >
              {message.text}
            </div>
          )}

          {selected && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Subject
                </label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Email body
                </label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={10}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  LinkedIn
                </label>
                <textarea
                  value={linkedIn}
                  onChange={(e) => setLinkedIn(e.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
                >
                  Save
                </button>
                <button
                  onClick={() => copyToClipboard(body)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
                >
                  Copy email
                </button>
                <button
                  onClick={() => copyToClipboard(linkedIn)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
                >
                  Copy LinkedIn
                </button>
                <button
                  onClick={handleDownloadEml}
                  disabled={!subject || !body}
                  className="rounded-lg bg-[#00356b] px-4 py-2 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
                >
                  Download .eml
                </button>
                <button
                  onClick={handleOutlookDraft}
                  className="rounded-lg border border-[#0078d4] px-4 py-2 text-sm font-medium text-[#0078d4] hover:bg-blue-50"
                >
                  {outlookToken ? "Create Outlook draft" : "Connect Outlook"}
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Download .eml files to open in Outlook and send manually from your Yale account. No OAuth required.
              </p>
            </>
          )}
        </div>
      </div>

      <Link href="/batch" className="text-sm font-medium text-[#00356b] hover:underline">
        Batch generation →
      </Link>
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense fallback={<div className="text-slate-500">Loading…</div>}>
      <StudioContent />
    </Suspense>
  );
}
