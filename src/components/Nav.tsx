"use client";

import Link from "next/link";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/upload", label: "Upload" },
  { href: "/contacts", label: "Contacts" },
  { href: "/leads", label: "Lead Finder" },
  { href: "/studio", label: "Message Studio" },
  { href: "/batch", label: "Batch" },
  { href: "/outlook", label: "Outlook Queue" },
  { href: "/admin", label: "Conference Admin" },
];

export default function Nav() {
  return (
    <nav className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link
          href="/"
          className="text-lg font-semibold text-[#00356b] no-underline"
        >
          ELC Outreach Engine
        </Link>
        <div className="flex gap-1">
          {NAV.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 no-underline transition hover:bg-slate-100 hover:text-slate-900"
            >
              {label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
