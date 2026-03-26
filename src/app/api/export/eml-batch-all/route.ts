import { NextResponse } from "next/server";
import archiver from "archiver";
import { Writable } from "stream";
import { prisma } from "@/lib/db";
import { buildEml } from "@/lib/email/buildEml";

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 50) || "Contact";
}

/**
 * GET: Export all contacts that have a drafted email message as a single .zip
 */
export async function GET() {
  try {
    // Query messages first, then keep exactly one (latest) per contact
    const messages = await prisma.message.findMany({
      where: {
        channel: "email",
        subject: { not: null },
        body: { not: null },
      },
      orderBy: { createdAt: "desc" },
      include: { contact: true },
    });

    // One message per contact (latest per contactId)
    const byContactId = new Map<string, (typeof messages)[0]>();
    for (const msg of messages) {
      if (msg.contact?.email && !byContactId.has(msg.contactId)) {
        byContactId.set(msg.contactId, msg);
      }
    }
    const messagesToZip = Array.from(byContactId.values());

    if (messagesToZip.length === 0) {
      return NextResponse.json(
        { error: "No drafted email messages found" },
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

    for (const msg of messagesToZip) {
      const contact = msg.contact!;
      const subject = msg.subject ?? "";
      const body = msg.body ?? "";
      try {
        const eml = buildEml({
          to: contact.email,
          subject,
          bodyText: body,
        });
        // Unique filename per contact (append short id so same name never overwrites)
        const shortId = contact.id.slice(-8);
        const baseName =
          contact.lastName && contact.firstName
            ? `ELC_Invite_${sanitizeFilename(contact.lastName)}_${sanitizeFilename(contact.firstName)}_${shortId}`
            : `ELC_Invite_${contact.id}`;
        archive.append(eml, { name: `${baseName}.eml` });
      } catch (err) {
        console.error("buildEml error for contact", contact.id, err);
        throw err;
      }
    }

    await archive.finalize();
    await finished;

    const messageIds = messagesToZip.map((m) => m.id);
    if (messageIds.length > 0) {
      await prisma.message.updateMany({
        where: { id: { in: messageIds } },
        data: { status: "exported" },
      });
    }

    const zipBuffer = Buffer.concat(chunks);
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `ELC_Outreach_EML_All_${dateStr}.zip`;

    return new NextResponse(zipBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Batch EML export all error:", error);
    return NextResponse.json(
      { error: "Failed to export EML", details: message },
      { status: 500 }
    );
  }
}
