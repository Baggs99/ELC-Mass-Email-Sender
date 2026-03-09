import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const sessions = await prisma.session.findMany({
    orderBy: { title: "asc" },
  });
  return NextResponse.json(sessions);
}
