import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const status = request.nextUrl.searchParams.get("status");
    const where = status ? { outreachStatus: status } : undefined;

    const contacts = await prisma.contact.findMany({
      where,
      include: {
        relevantSession: true,
        messages: {
          where: { channel: "email" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const latestMessage = (c: { messages: { subject: string | null; body: string | null }[] }) =>
      c.messages[0];

    const rows = contacts.map((c) => [
      c.firstName,
      c.lastName,
      c.email,
      c.organization ?? "",
      c.title ?? "",
      c.university ?? "",
      c.relevantSession?.title ?? "",
      latestMessage(c)?.subject ?? "",
      (latestMessage(c)?.body ?? "").replace(/\n/g, " ").replace(/"/g, '""'),
      c.outreachStatus,
    ]);

    const headers = [
      "First Name",
      "Last Name",
      "Email",
      "Organization",
      "Title",
      "University",
      "Relevant Session",
      "Subject",
      "Email Body",
      "Status",
    ];

    const csvContent = [
      headers.join(","),
      ...rows.map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");

    return new NextResponse(csvContent, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="elc-contacts-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    console.error("Error exporting:", error);
    return NextResponse.json(
      { error: "Failed to export" },
      { status: 500 }
    );
  }
}
