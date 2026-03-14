# ELC Outreach Engine

A lightweight outreach CRM, lead finder, and AI email drafting tool for the **Yale Education Leadership Conference (ELC)**. Helps conference organizers increase attendee registration through personalized outreach at scale.

## Features

- **Contact Database** – Import CSV/Excel, edit contacts, tag and filter
- **Lead Finder** – AI discovery of universities, organizations, and person targets; relevance scoring; lead review UI; add to contacts
- **Session Relevance** – Auto-suggest relevant session and keynote per contact
- **AI Message Generator** – Individual and group-leader emails, LinkedIn messages, multiple templates
- **Message Studio** – Generate, edit, regenerate, and approve outreach copy
- **.eml Export** – Download emails to open in Outlook and send manually (no OAuth)
- **Outlook Integration** – Optional Microsoft Graph API for creating drafts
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

Create a `.env` file in the project root with:

```env
# Database
DATABASE_URL="file:./dev.db"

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

**Important:** After editing `.env`, restart the dev server (`npm run dev`). Environment variables are loaded at startup and will not update until you restart.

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
| **Message Studio** | Select contact, generate, edit, download .eml |
| **Batch** | Generate emails for multiple contacts |
| **Outlook Queue** | Drafted/sent lists, export .eml (zip) or CSV |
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

## Sending Outreach (MVP Default: .eml Export)

**Recommended workflow:** Download `.eml` files and open them in Outlook to send manually from your Yale account. No OAuth or Microsoft Graph required.

1. In **Message Studio**, generate an email, then click **Download .eml**.
2. Open the downloaded `.eml` file in Outlook (double-click or File → Open).
3. Review and send from your Yale account.

For batch sending: **Outlook Queue** → **Export all as .eml (zip)** to download a zip of all drafted emails. Open each `.eml` in Outlook and send.

### Outlook Draft Compatibility

Exported `.eml` files are generated for optimal draft behavior in Outlook Desktop:

- **X-Unsent: 1** – Outlook treats the file as an unsent draft (compose mode) rather than a received message.
- **Multipart MIME** – Plain text and HTML alternatives ensure clickable links and clean formatting.
- **Markdown links** – `[here](url)` in message bodies are converted to HTML hyperlinks.
- **CRLF line endings** – Standard for RFC 822 / Outlook compatibility.

Optional env vars for the From header: `ELC_SENDER_EMAIL`, `ELC_SENDER_NAME`. Defaults: `dan.baglini@yale.edu`, `Dan Baglini`.

## Outlook API (Optional)

Direct Outlook integration via Microsoft Graph requires Azure AD admin approval and OAuth setup. If configured:

1. Configure Azure AD app (redirect URI, permissions).
2. In Message Studio, click "Connect Outlook".
3. Sign in with Yale Microsoft account.
4. "Create Outlook draft" adds the email to your Outlook Drafts folder.

**Note:** University IT may require admin approval for Mail.Send permissions. Use .eml export if Outlook API is not available.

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

## Combined Lead Import (ELC with registrant suppression)

The app can import the normalized ELC combined lead file so already-registered attendees are excluded from outbound campaigns by default.

**File:** Use `ELC_Combined_Lead_Import_with_Registrant_Suppression.xlsx` (sheet `import_ready_leads`) or `ELC_Combined_Lead_Import_with_Registrant_Suppression.csv`, typically in the project root or parent folder.

**In the UI:**
1. Go to **Upload** → **ELC combined lead import (with registrant suppression)**.
2. Select the CSV or XLSX file → **Preview** to see rows and counts (flagged for review, already registered, outreach eligible).
3. Click **Confirm import** to write to the database.
4. Use **Contacts** → **Outreach Eligible** or filter by “Outreach eligible only” to see contacts that are not suppressed.

**From the command line:**
```bash
# Default path: ../ELC_Combined_Lead_Import_with_Registrant_Suppression.csv
npm run import:combined-lead

# Or pass the file path:
npx tsx scripts/import-combined-lead.ts path/to/file.csv
```

**Suppression rules:** Contacts with `registered_for_elc_2026` or `suppress_outreach` or `do_not_contact` are kept in the database but excluded from batch send and “ready to send” lists by default. Batch Generation uses **Outreach eligible** contacts only unless you check “Include suppressed”. An admin can override per contact via the API or a future admin UI.

## Scripts

- `npm run dev` – Start dev server
- `npm run build` – Production build
- `npm run db:seed` – Seed conference data
- `npm run db:reset` – Reset database
- `npm run import:combined-lead` – Import ELC combined lead file (CSV/XLSX) with registrant suppression

## Future Expansion

Designed to support: sponsor outreach, speaker outreach, multi-user collaboration, duplicate detection, enrichment APIs, registration sync, follow-up automation, response parsing.
