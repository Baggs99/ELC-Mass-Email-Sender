import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/**
 * GET: Return contact IDs that have an email message in draft status (not sent).
 */
export async function GET() {
  try {
    const messages = await prisma.message.findMany({
      where: {
        channel: "email",
        status: "draft",
      },
      select: { contactId: true },
      distinct: ["contactId"],
    });

    const contactIds = messages.map((m) => m.contactId);

    return NextResponse.json({ contactIds });
  } catch (error) {
    console.error("Error fetching drafted contact IDs:", error);
    return NextResponse.json(
      { error: "Failed to fetch drafted contacts" },
      { status: 500 }
    );
  }
}
