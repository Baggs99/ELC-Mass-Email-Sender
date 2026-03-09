"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface Analytics {
  totalContacts: number;
  totalGroupLeaders: number;
  emailsDrafted: number;
  emailsSent: number;
  replies: number;
  registrations: number;
}

export default function OverviewPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then(setAnalytics);
  }, []);

  const cards = analytics
    ? [
        { label: "Total contacts", value: analytics.totalContacts, href: "/contacts" },
        { label: "Group leaders", value: analytics.totalGroupLeaders, href: "/contacts?isGroupLeader=true" },
        { label: "Emails drafted", value: analytics.emailsDrafted, href: "/studio" },
        { label: "Emails sent", value: analytics.emailsSent },
        { label: "Replies", value: analytics.replies },
        { label: "Registrations", value: analytics.registrations },
      ]
    : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Overview</h1>
        <p className="mt-1 text-slate-600">
          Yale Education Leadership Conference — outreach at a glance
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href ?? "#"}
            className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 ${
              !c.href ? "pointer-events-none" : ""
            }`}
          >
            <p className="text-sm font-medium text-slate-500">{c.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{c.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">Quick actions</h2>
          <div className="mt-4 flex flex-col gap-2">
            <Link
              href="/upload"
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 no-underline transition hover:bg-slate-50"
            >
              Upload contacts
            </Link>
            <Link
              href="/leads"
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 no-underline transition hover:bg-slate-50"
            >
              Find leads
            </Link>
            <Link
              href="/studio"
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 no-underline transition hover:bg-slate-50"
            >
              Generate messages
            </Link>
            <Link
              href="/outlook"
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 no-underline transition hover:bg-slate-50"
            >
              Outlook queue
            </Link>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">Core questions</h2>
          <ul className="mt-4 list-inside list-disc space-y-1 text-sm text-slate-600">
            <li>Who should I contact next?</li>
            <li>Why are they a good fit for the ELC?</li>
            <li>Which session or keynote should I mention?</li>
            <li>What should I say to them?</li>
            <li>Have I already contacted them?</li>
            <li>Did they reply or register?</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
