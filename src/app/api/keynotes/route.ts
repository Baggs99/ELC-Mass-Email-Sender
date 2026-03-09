import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const keynotes = await prisma.keynote.findMany({
    orderBy: { speakerName: "asc" },
  });
  return NextResponse.json(keynotes);
}
