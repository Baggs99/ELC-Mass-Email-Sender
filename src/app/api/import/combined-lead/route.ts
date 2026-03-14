import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { normalizeLeadRow } from "@/lib/combinedLeadImport";

const SHEET_NAME = "import_ready_leads";

function parseFile(buffer: Buffer, filename: string): Record<string, unknown>[] {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "csv") {
    const text = buffer.toString("utf-8");
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
    });
    return parsed.data;
  }
  if (ext === "xlsx" || ext === "xls") {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheet = workbook.SheetNames.includes(SHEET_NAME)
      ? workbook.Sheets[SHEET_NAME]
      : workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  }
  throw new Error("Unsupported file type. Use CSV or XLSX.");
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const rawRows = parseFile(buffer, file.name);

    let imported = 0;
    let skipped = 0;
    let needsManualReviewCount = 0;
    let registeredCount = 0;
    let missingPrimaryEmailCount = 0;
    let hasSecondaryEmailCount = 0;
    let suppressedCount = 0;

    const dataForRow = (row: ReturnType<typeof normalizeLeadRow>, contactEmail: string, firstName: string, lastName: string) => ({
      firstName: firstName || "Unknown",
      lastName: lastName || firstName || "Contact",
      fullName: row.fullName,
      email: contactEmail,
      title: row.title,
      organization: row.organization,
      university: row.organization,
      department: row.departmentOrSegment,
      linkedInUrl: row.linkedinUrl,
      region: row.state ? [row.city, row.state].filter(Boolean).join(", ") : row.city,
      notes: row.notes,
      source: row.sourceList ?? "combined_import",
      outreachStatus: row.outreachStatus ?? "not_contacted",
      isGroupLeader: row.isGroupLeader,
      externalLeadId: row.externalLeadId,
      sourceList: row.sourceList,
      sourceSheet: row.sourceSheet,
      rawSourceRow: row.rawSourceRow,
      contactClass: row.contactClass,
      outreachType: row.outreachType,
      defaultMessageType: row.defaultMessageType,
      subOrganization: row.subOrganization,
      departmentOrSegment: row.departmentOrSegment,
      emailPrimary: row.emailPrimary,
      emailSecondary: row.emailSecondary,
      city: row.city,
      state: row.state,
      gradYear: row.gradYear,
      suggestedAudienceSegment: row.suggestedAudienceSegment,
      suggestedSessionTitle: row.suggestedSessionTitle,
      dataQuality: row.dataQuality,
      needsManualReview: row.needsManualReview,
      doNotContact: row.doNotContact,
      conferenceName: row.conferenceName,
      conferenceDate: row.conferenceDate,
      registrationLink: row.registrationLink,
      importReady: row.importReady,
      registeredForElc2026: row.registeredForElc2026,
      registrationMatchType: row.registrationMatchType,
      registrationMatchValue: row.registrationMatchValue,
      registrationDate: row.registrationDate,
      suppressOutreach: row.suppressOutreach,
    });

    for (let i = 0; i < rawRows.length; i++) {
      const row = normalizeLeadRow(rawRows[i]);
      const email = row.emailPrimary?.trim() || row.emailSecondary?.trim();
      const firstName = row.firstName?.trim() || row.fullName?.trim() || row.organization?.trim() || "Unknown";
      const lastName = row.lastName?.trim() || "";
      const contactEmail = email || `no-email-${row.externalLeadId ?? i}-@elc.placeholder`;
      if (!contactEmail && !row.organization) {
        skipped++;
        continue;
      }

      const data = dataForRow(row, contactEmail, firstName, lastName);

      if (row.externalLeadId) {
        const existing = await prisma.contact.findFirst({
          where: { externalLeadId: row.externalLeadId },
        });
        if (existing) {
          await prisma.contact.update({ where: { id: existing.id }, data });
        } else {
          await prisma.contact.create({ data });
        }
      } else {
        await prisma.contact.create({ data });
      }

      imported++;
      if (row.needsManualReview) needsManualReviewCount++;
      if (row.registeredForElc2026) registeredCount++;
      if (!row.emailPrimary || row.emailPrimary.trim() === "") missingPrimaryEmailCount++;
      if (row.emailSecondary) hasSecondaryEmailCount++;
      if (row.registeredForElc2026 || row.suppressOutreach) suppressedCount++;
    }

    return NextResponse.json({
      success: true,
      imported,
      skipped,
      summary: {
        totalProcessed: rawRows.length,
        needsManualReviewCount,
        registeredCount,
        missingPrimaryEmailCount,
        hasSecondaryEmailCount,
        suppressedCount,
      },
    });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Import failed" },
      { status: 500 }
    );
  }
}
