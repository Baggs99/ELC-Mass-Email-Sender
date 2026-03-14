import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import {
  normalizeLeadRow,
  isOutreachEligible,
  type NormalizedLeadRow,
} from "@/lib/combinedLeadImport";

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

    const rows: NormalizedLeadRow[] = [];
    let needsManualReviewCount = 0;
    let registeredCount = 0;
    let missingPrimaryEmailCount = 0;
    let hasSecondaryEmailCount = 0;
    let suppressedCount = 0;
    let outreachEligibleCount = 0;

    for (const raw of rawRows) {
      const row = normalizeLeadRow(raw);
      rows.push(row);
      if (row.needsManualReview) needsManualReviewCount++;
      if (row.registeredForElc2026) registeredCount++;
      if (!row.emailPrimary || row.emailPrimary.trim() === "") missingPrimaryEmailCount++;
      if (row.emailSecondary) hasSecondaryEmailCount++;
      if (row.registeredForElc2026 || row.suppressOutreach) suppressedCount++;
      if (isOutreachEligible(row)) outreachEligibleCount++;
    }

    return NextResponse.json({
      rows,
      summary: {
        totalRows: rows.length,
        needsManualReviewCount,
        registeredCount,
        missingPrimaryEmailCount,
        hasSecondaryEmailCount,
        suppressedCount,
        outreachEligibleCount,
      },
    });
  } catch (error) {
    console.error("Preview error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Preview failed" },
      { status: 500 }
    );
  }
}
