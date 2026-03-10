# ELC Outreach Engine

A lightweight outreach CRM, lead finder, and AI email drafting tool for the **Yale Education Leadership Conference (ELC)**. Helps conference organizers increase attendee registration through personalized outreach at scale.

## Features

- **Contact Database** – Import CSV/Excel, edit contacts, tag and filter
- **Lead Finder** – AI discovery of universities, organizations, and person targets; relevance scoring; lead review UI; add to contacts
- **Session Relevance** – Auto-suggest relevant session and keynote per contact
- **AI Message Generator** – Individual and group-leader emails, LinkedIn messages, multiple templates
- **Message Studio** – Generate, edit, regenerate, and approve outreach copy
- **Outlook Integration** – Microsoft Graph API: create drafts, send from Yale email
- **Outreach Tracking** – Status workflow, dashboard metrics, export for mail merge
- **Conference Admin** – Edit event metadata, sessions, keynotes

## Tech Stack

- **Frontend:** Next.js 16, React 19, Tailwind CSS
- **Backend:** Next.js API Routes (Node.js)
- **Database:** SQLite (Prisma ORM), Postgres-ready
- **AI:** OpenAI API (gpt-4o-mini)
- **Outlook:** Microsoft Graph API

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Installation

```bash
cd elc-email-generator
npm install
```

### Environment Variables

Copy `.env.example` to `.env`:

```env
# Required for AI
OPENAI_API_KEY=your-openai-api-key

# Optional – Outlook integration
AZURE_CLIENT_ID=your-azure-client-id
AZURE_CLIENT_SECRET=your-azure-client-secret
AZURE_TENANT_ID=your-azure-tenant-id
NEXTAUTH_URL=http://localhost:3000
```

- **OpenAI:** [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
- **Azure AD:** Register app at [portal.azure.com](https://portal.azure.com). Redirect URI: `http://localhost:3000/api/outlook/callback`. Permissions: `Mail.Send`, `Mail.ReadWrite`, `User.Read`.

### Database

```bash
npx prisma migrate dev
npm run db:seed
```

### Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Pages

| Page | Purpose |
|------|---------|
| **Overview** | Metrics and quick actions |
| **Upload** | CSV/Excel import with session suggestions |
| **Contacts** | Table, filters, status, link to Message Studio |
| **Lead Finder** | Segments, AI suggestions, convert to contacts |
| **Message Studio** | Select contact, generate, edit, Outlook draft |
| **Batch** | Generate emails for multiple contacts |
| **Outlook Queue** | Drafted/sent lists, export |
| **Conference Admin** | Event metadata, sessions, keynotes |

## Data Model

- **contacts** – Full contact fields, tags, `relevantSessionId`, `relevantKeynoteId`
- **sessions** – 6 breakout sessions (seeded)
- **keynotes** – Eli Luberoff, Dr. Warren G. Morgan II (seeded)
- **messages** – Per-contact draft/sent messages
- **leads** – Suggested leads from AI or segments
- **event_metadata** – Conference name, date, location, description

## Session Relevance Logic

Contacts are matched to sessions by title, organization, department, notes, tags:

- Policy → State Government's Role in Education Policy
- International/comparative → What the US Can Learn from International Education
- AI/edtech → AI-Driven Learning
- Neurodiversity/special ed → The Neurodivergent Classroom
- Nonprofit/cross-sector → Filling the Gap
- Educator/teacher → Leading Without Leadership Titles

## Outlook Integration

1. Configure Azure AD app (redirect URI, permissions).
2. In Message Studio, click "Connect Outlook".
3. Sign in with Yale Microsoft account.
4. "Create Outlook draft" adds the email to your Outlook Drafts folder.

**Fallback:** Export CSV and use mail merge.

## Lead Finder

The Lead Finder helps discover 200–500 potential attendees in New England.

**Discovery workflows:**
- **Universities** – AI-generated list of universities with relevant education programs (e.g. Harvard, Yale, Brown, MIT, UConn)
- **Organizations** – Education nonprofits, think tanks (e.g. EdTrust, Digital Promise)
- **Person targets** – Role-based suggestions for a given institution or organization

**Categories** (map to sessions): Education Policy, International/Comparative, AI/EdTech, Neurodiversity, Cross-Sector, Educator Leadership

**Relevance scoring:** Low / Moderate / High based on role alignment, New England location, group leader potential, education org, Yale connection

**Lead review:** Edit, approve, reject, add email/LinkedIn, assign session, mark group leader, add to contacts

## Sample CSV

See `public/sample-contacts.csv`. Columns: First Name, Last Name, Email, Organization, Title, University, Department, Group Leader, Notes.

## Scripts

- `npm run dev` – Start dev server
- `npm run build` – Production build
- `npm run db:seed` – Seed conference data
- `npm run db:reset` – Reset database

## Future Expansion

Designed to support: sponsor outreach, speaker outreach, multi-user collaboration, duplicate detection, enrichment APIs, registration sync, follow-up automation, response parsing.
