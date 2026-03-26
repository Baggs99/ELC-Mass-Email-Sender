import { NextRequest, NextResponse } from "next/server";
import archiver from "archiver";
import { Writable } from "stream";
import { prisma } from "@/lib/db";
import { buildEml } from "@/lib/email/buildEml";

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 50) || "Contact";
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { contactIds } = body as { contactIds: string[] };

    if (!Array.isArray(contactIds) || contactIds.length === 0) {
      return NextResponse.json(
        { error: "contactIds array is required and must not be empty" },
        { status: 400 }
      );
    }

    const contacts = await prisma.contact.findMany({
      where: { id: { in: contactIds } },
      include: {
        messages: {
          where: { channel: "email" },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    const messagesToZip: { contact: typeof contacts[0]; message: typeof contacts[0]["messages"][0] }[] = [];
    for (const contact of contacts) {
      const msg = contact.messages[0];
      if (msg?.subject && msg?.body && contact.email) {
        messagesToZip.push({ contact, message: msg });
      }
    }

    if (messagesToZip.length === 0) {
      return NextResponse.json(
        { error: "No drafted email messages found for the selected contacts" },
        { status: 400 }
      );
    }

    const archive = archiver("zip", { zlib: { level: 9 } });
    const chunks: Buffer[] = [];
    const collector = new Writable({
      write(chunk: Buffer, _encoding, callback) {
        chunks.push(chunk);
        callback();
      },
    });

    archive.pipe(collector);

    const finished = new Promise<void>((resolve, reject) => {
      collector.on("finish", resolve);
      collector.on("error", reject);
      archive.on("error", reject);
    });

    for (const { contact, message } of messagesToZip) {
      const eml = buildEml({
        to: contact.email,
        subject: message.subject!,
        bodyText: message.body ?? "",
      });
      const shortId = contact.id.slice(-8);
      const baseName =
        contact.lastName && contact.firstName
          ? `ELC_Invite_${sanitizeFilename(contact.lastName)}_${sanitizeFilename(contact.firstName)}_${shortId}`
          : `ELC_Invite_${contact.id}`;
      archive.append(eml, { name: `${baseName}.eml` });
    }

    await archive.finalize();
    await finished;

    await prisma.message.updateMany({
      where: { id: { in: messagesToZip.map((m) => m.message.id) } },
      data: { status: "exported" },
    });

    const zipBuffer = Buffer.concat(chunks);
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `ELC_Outreach_EML_Batch_${dateStr}.zip`;

    return new NextResponse(zipBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Batch EML export error:", error);
    return NextResponse.json(
      { error: "Failed to export batch EML" },
      { status: 500 }
    );
  }
}
