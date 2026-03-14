/**
 * Seed/test script: import the ELC combined lead file (CSV or XLSX) into the database.
 * Usage:
 *   npx tsx scripts/import-combined-lead.ts [path-to-file]
 *   COMBINED_LEAD_IMPORT_PATH=./path/to/file.csv npx tsx scripts/import-combined-lead.ts
 *
 * Default path: ../ELC_Combined_Lead_Import_with_Registrant_Suppression.csv (sibling of elc-email-generator).
 */

import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { normalizeLeadRow } from "../src/lib/combinedLeadImport";

const prisma = new PrismaClient();
const SHEET_NAME = "import_ready_leads";

function parseFile(filePath: string): Record<string, unknown>[] {
  const ext = path.extname(filePath).toLowerCase().slice(1);
  const buffer = fs.readFileSync(filePath);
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
  throw new Error("Unsupported file type. Use .csv or .xlsx");
}

async function main() {
  const pathArg = process.argv[2];
  const envPath = process.env.COMBINED_LEAD_IMPORT_PATH;
  const defaultPath = path.resolve(
    process.cwd(),
    "..",
    "ELC_Combined_Lead_Import_with_Registrant_Suppression.csv"
  );
  const filePath = pathArg || envPath || defaultPath;

  if (!fs.existsSync(filePath)) {
    console.error("File not found:", filePath);
    console.error("Usage: npx tsx scripts/import-combined-lead.ts [path]");
    process.exit(1);
  }

  console.log("Reading", filePath);
  const rawRows = parseFile(filePath);
  console.log("Rows found:", rawRows.length);

  let imported = 0;
  let skipped = 0;
  const dataForRow = (
    row: ReturnType<typeof normalizeLeadRow>,
    contactEmail: string,
    firstName: string,
    lastName: string
  ) => ({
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
    const firstName =
      row.firstName?.trim() || row.fullName?.trim() || row.organization?.trim() || "Unknown";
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
  }

  console.log("Done. Imported:", imported, "Skipped:", skipped);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
