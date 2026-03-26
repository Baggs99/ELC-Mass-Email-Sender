import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { buildEml } from "@/lib/email/buildEml";

/**
 * GET: Export the latest drafted email for this contact as .eml
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ contactId: string }> }
) {
  try {
    const { contactId } = await params;
    const contact = await prisma.contact.findUnique({
      where: { id: contactId },
      include: {
        messages: {
          where: { channel: "email" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!contact?.email) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    const message = contact.messages[0];
    if (!message?.subject || !message?.body) {
      return NextResponse.json(
        { error: "No drafted email for this contact" },
        { status: 404 }
      );
    }

    const eml = buildEml({
      to: contact.email,
      subject: message.subject,
      bodyText: message.body,
    });

    const baseName = [contact.lastName, contact.firstName].filter(Boolean).join("_") || contact.id;
    const safeName = baseName.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
    const filename = `ELC_Invite_${safeName}.eml`;

    return new NextResponse(eml, {
      status: 200,
      headers: {
        "Content-Type": "message/rfc822",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("EML export by contact error:", error);
    return NextResponse.json(
      { error: "Failed to export EML" },
      { status: 500 }
    );
  }
}
