import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { buildEml } from "@/lib/email/buildEml";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { to, subject, body: emailBody, cc, bcc, from, senderName, messageId, markExported } = body;

    if (!to || !subject) {
      return NextResponse.json(
        { error: "to and subject are required" },
        { status: 400 }
      );
    }

    if (markExported && messageId) {
      await prisma.message.update({
        where: { id: messageId },
        data: { status: "exported" },
      });
    }

    const eml = buildEml({
      from,
      to,
      subject,
      bodyText: emailBody ?? "",
      cc,
      bcc,
      senderName,
    });

    const filename = `ELC_Invite_${Date.now()}.eml`;

    return new NextResponse(eml, {
      status: 200,
      headers: {
        "Content-Type": "message/rfc822",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("EML export error:", error);
    return NextResponse.json(
      { error: "Failed to export EML" },
      { status: 500 }
    );
  }
}
