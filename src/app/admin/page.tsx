"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface EventMeta {
  id: string;
  conferenceName: string;
  conferenceDate: string;
  location: string;
  address: string;
  registrationLink: string | null;
  generalDescription: string | null;
}

interface Session {
  id: string;
  title: string;
  description: string | null;
}

interface Keynote {
  id: string;
  speakerName: string;
  title: string | null;
  organization: string | null;
}

export default function AdminPage() {
  const [event, setEvent] = useState<EventMeta | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [keynotes, setKeynotes] = useState<Keynote[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/event-metadata").then((r) => r.json()),
      fetch("/api/sessions").then((r) => r.json()),
      fetch("/api/keynotes").then((r) => r.json()),
    ]).then(([e, s, k]) => {
      setEvent(e);
      setSessions(s);
      setKeynotes(k);
      setLoading(false);
    });
  }, []);

  async function handleSaveEvent() {
    if (!event) return;
    setSaving(true);
    try {
      const res = await fetch("/api/event-metadata", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
      });
      const updated = await res.json();
      setEvent(updated);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-slate-500">Loading…</div>;
  if (!event) return <div>No event metadata. Run db:seed.</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Conference Content Admin</h1>
        <p className="mt-1 text-slate-600">
          Edit conference metadata, sessions, and keynotes.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Event metadata</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Conference name
            </label>
            <input
              value={event.conferenceName}
              onChange={(e) =>
                setEvent((p) => (p ? { ...p, conferenceName: e.target.value } : null))
              }
              className="w-full rounded-lg border border-slate-300 px-4 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Date
            </label>
            <input
              value={event.conferenceDate}
              onChange={(e) =>
                setEvent((p) => (p ? { ...p, conferenceDate: e.target.value } : null))
              }
              className="w-full rounded-lg border border-slate-300 px-4 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Location
            </label>
            <input
              value={event.location}
              onChange={(e) =>
                setEvent((p) => (p ? { ...p, location: e.target.value } : null))
              }
              className="w-full rounded-lg border border-slate-300 px-4 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Address
            </label>
            <input
              value={event.address}
              onChange={(e) =>
                setEvent((p) => (p ? { ...p, address: e.target.value } : null))
              }
              className="w-full rounded-lg border border-slate-300 px-4 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Registration link
            </label>
            <input
              value={event.registrationLink ?? ""}
              onChange={(e) =>
                setEvent((p) =>
                  p ? { ...p, registrationLink: e.target.value || null } : null
                )
              }
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-300 px-4 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              value={event.generalDescription ?? ""}
              onChange={(e) =>
                setEvent((p) =>
                  p ? { ...p, generalDescription: e.target.value || null } : null
                )
              }
              rows={4}
              className="w-full rounded-lg border border-slate-300 px-4 py-2"
            />
          </div>
          <button
            onClick={handleSaveEvent}
            disabled={saving}
            className="rounded-lg bg-[#00356b] px-4 py-2 text-sm font-medium text-white hover:bg-[#286dc0] disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save event metadata"}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Sessions</h2>
        <p className="mt-1 text-sm text-slate-600">
          Seeded from db:seed. Full CRUD can be added later.
        </p>
        <ul className="mt-4 space-y-2">
          {sessions.map((s) => (
            <li key={s.id} className="rounded-lg border border-slate-100 p-3">
              <p className="font-medium">{s.title}</p>
              {s.description && (
                <p className="mt-1 text-sm text-slate-600">{s.description}</p>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Keynotes</h2>
        <ul className="mt-4 space-y-2">
          {keynotes.map((k) => (
            <li key={k.id} className="rounded-lg border border-slate-100 p-3">
              <p className="font-medium">{k.speakerName}</p>
              <p className="text-sm text-slate-600">
                {k.title}
                {k.organization && ` — ${k.organization}`}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
