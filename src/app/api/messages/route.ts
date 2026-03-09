import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const contactId = request.nextUrl.searchParams.get("contactId");
  if (!contactId) {
    return NextResponse.json({ error: "contactId required" }, { status: 400 });
  }
  const messages = await prisma.message.findMany({
    where: { contactId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(messages);
}
