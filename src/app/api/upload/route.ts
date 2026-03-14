import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { suggestRelevantSession, suggestRelevantKeynote } from "@/lib/sessionRelevance";
import Papa from "papaparse";
import * as XLSX from "xlsx";

const COLUMN_MAP: Record<string, string> = {
  "first name": "firstName",
  firstname: "firstName",
  first_name: "firstName",
  "last name": "lastName",
  lastname: "lastName",
  last_name: "lastName",
  "full name": "fullName",
  fullname: "fullName",
  full_name: "fullName",
  email: "email",
  email_primary: "email",
  "email primary": "email",
  email_secondary: "emailSecondary",
  "email secondary": "emailSecondary",
  organization: "organization",
  organisation: "organization",
  title: "title",
  university: "university",
  department: "department",
  "linkedin url": "linkedInUrl",
  linkedin: "linkedInUrl",
  linkedin_url: "linkedInUrl",
  "contact type": "contactType",
  contact_type: "contactType",
  region: "region",
  notes: "notes",
  source: "source",
  "group leader": "isGroupLeader",
  group_leader: "isGroupLeader",
};

function normalizeValue(val: unknown): string | boolean | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s) return null;
  if (s.toLowerCase() === "yes" || s.toLowerCase() === "true" || s === "1")
    return true;
  if (s.toLowerCase() === "no" || s.toLowerCase() === "false" || s === "0")
    return false;
  return s;
}

function mapRow(
  row: Record<string, string>
): Record<string, string | boolean | null> {
  const mapped: Record<string, string | boolean | null> = {};
  for (const [key, val] of Object.entries(row)) {
    const normalizedKey = COLUMN_MAP[key.toLowerCase().trim()] || key;
    mapped[normalizedKey] = normalizeValue(val);
  }
  return mapped;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const filesInput = formData.getAll("files");
    const singleFile = formData.get("file") as File | null;
    const files: File[] = filesInput.length > 0
      ? (filesInput as File[])
      : singleFile
        ? [singleFile]
        : [];
    if (files.length === 0) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    const suggestSessions = formData.get("suggestSessions") === "true";
    const [sessions, keynotes] = suggestSessions
      ? await Promise.all([
          prisma.session.findMany({ select: { id: true, title: true } }),
          prisma.keynote.findMany({
            select: { id: true, speakerName: true, title: true },
          }),
        ])
      : [[], []];

    let created = 0;
    let skipped = 0;

    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = file.name.split(".").pop()?.toLowerCase();
      let rows: Record<string, string>[];

      if (ext === "csv") {
        const text = buffer.toString("utf-8");
        const parsed = Papa.parse<Record<string, string>>(text, {
          header: true,
          skipEmptyLines: true,
        });
        rows = parsed.data;
      } else if (ext === "xlsx" || ext === "xls") {
        const workbook = XLSX.read(buffer, { type: "buffer" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);
      } else {
        continue; // skip unsupported files
      }

      for (const row of rows) {
        const mapped = mapRow(row);
        const firstName = mapped.firstName ?? mapped.fullName ?? mapped.organization ?? mapped["First Name"];
        const lastName = mapped.lastName ?? mapped["Last Name"] ?? (firstName ? "Contact" : null);
        const email = mapped.email ?? mapped.emailSecondary ?? mapped["Email"];

        if (!firstName || !lastName || !email) {
          skipped++;
          continue;
        }

        const isGroupLeader =
          mapped.isGroupLeader === true ||
          String(mapped.isGroupLeader).toLowerCase() === "yes";

        const contact = await prisma.contact.create({
          data: {
            firstName: String(firstName),
            lastName: String(lastName),
            fullName: mapped.fullName
              ? String(mapped.fullName)
              : `${firstName} ${lastName}`,
            email: String(email),
            organization: mapped.organization ? String(mapped.organization) : null,
            title: mapped.title ? String(mapped.title) : null,
            university: mapped.university ? String(mapped.university) : null,
            department: mapped.department ? String(mapped.department) : null,
            linkedInUrl: mapped.linkedInUrl ? String(mapped.linkedInUrl) : null,
            contactType: mapped.contactType ? String(mapped.contactType) : null,
            region: mapped.region ? String(mapped.region) : null,
            notes: mapped.notes ? String(mapped.notes) : null,
            source: mapped.source ? String(mapped.source) : "import",
            isGroupLeader,
          },
        });

        if (suggestSessions && sessions.length > 0) {
          const attrs = {
            title: contact.title,
            organization: contact.organization,
            department: contact.department,
            notes: contact.notes,
            tags: [] as string[],
          };
          const sessionSuggestion = suggestRelevantSession(attrs, sessions);
          const keynoteSuggestion = suggestRelevantKeynote(attrs, keynotes);
          if (sessionSuggestion || keynoteSuggestion) {
            await prisma.contact.update({
              where: { id: contact.id },
              data: {
                relevantSessionId: sessionSuggestion?.sessionId ?? undefined,
                relevantKeynoteId: keynoteSuggestion?.keynoteId ?? undefined,
              },
            });
          }
        }
        created++;
      }
    }

    return NextResponse.json({
      success: true,
      created,
      skipped,
      total: created + skipped,
      fileCount: files.length,
    });
  } catch (error) {
    console.error("Error uploading contacts:", error);
    return NextResponse.json(
      { error: "Failed to upload contacts" },
      { status: 500 }
    );
  }
}
