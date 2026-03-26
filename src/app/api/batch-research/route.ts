import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { resolveRecipientIdentity } from "@/lib/recipientIdentity";
import { buildRecipientResearch } from "@/lib/recipientResearch";

function streamEvent(data: object): string {
  return `data: ${JSON.stringify(data)}\n\n`;
}

/**
 * POST: Run recipient research for multiple contacts.
 * Body: { contactIds?: string[] } — if omitted, runs for drafted contacts missing personalization (confidence null or < 0.55).
 * Streams progress and final summary.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    let contactIds: string[] = body.contactIds;

    if (!Array.isArray(contactIds) || contactIds.length === 0) {
      const messages = await prisma.message.findMany({
        where: { channel: "email", status: "draft" },
        select: { contactId: true },
        distinct: ["contactId"],
      });
      const draftedIds = messages.map((m) => m.contactId);
      const contacts = await prisma.contact.findMany({
        where: { id: { in: draftedIds } },
        select: { id: true, personalizationConfidence: true },
      });
      contactIds = contacts
        .filter(
          (c) =>
            c.personalizationConfidence == null || c.personalizationConfidence < 0.55
        )
        .map((c) => c.id);
    }

    if (contactIds.length === 0) {
      return NextResponse.json({
        message: "No contacts to research",
        total: 0,
        succeeded: 0,
        failed: 0,
      });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const total = contactIds.length;
        let succeeded = 0;

        for (let i = 0; i < contactIds.length; i++) {
          const contactId = contactIds[i];
          try {
            const contact = await prisma.contact.findUnique({
              where: { id: contactId },
              include: { relevantSession: true },
            });
            if (!contact) {
              controller.enqueue(
                encoder.encode(
                  streamEvent({
                    current: i + 1,
                    total,
                    currentName: "Unknown",
                    success: false,
                  })
                )
              );
              continue;
            }

            controller.enqueue(
              encoder.encode(
                streamEvent({
                  current: i + 1,
                  total,
                  currentName: `${contact.firstName} ${contact.lastName}`,
                })
              )
            );

            const resolved = resolveRecipientIdentity({
              email: contact.email,
              organization: contact.organization,
              firstName: contact.firstName,
              lastName: contact.lastName,
              title: contact.title,
            });

            const research = await buildRecipientResearch(
              {
                email: contact.email,
                organization: contact.organization,
                firstName: contact.firstName,
                lastName: contact.lastName,
                title: contact.title,
                relevantSessionTitle: contact.relevantSession?.title,
              },
              resolved
            );

            const confidence = Math.max(resolved.confidence, research.confidence);

            await prisma.contact.update({
              where: { id: contactId },
              data: {
                inferredFirstName: resolved.firstName || null,
                inferredLastName: resolved.lastName || null,
                inferredTitle: resolved.title,
                inferredProfileUrl: resolved.profileUrl,
                personalizationConfidence: confidence,
                personalizationSummary: research.summary || null,
                personalizationSource: "research",
              },
            });

            succeeded++;
            controller.enqueue(
              encoder.encode(
                streamEvent({
                  current: i + 1,
                  total,
                  currentName: `${contact.firstName} ${contact.lastName}`,
                  success: true,
                })
              )
            );
          } catch (err) {
            const contact = await prisma.contact.findUnique({
              where: { id: contactId },
              select: { firstName: true, lastName: true },
            });
            controller.enqueue(
              encoder.encode(
                streamEvent({
                  current: i + 1,
                  total,
                  currentName: contact
                    ? `${contact.firstName} ${contact.lastName}`
                    : "Unknown",
                  success: false,
                  error: err instanceof Error ? err.message : "Unknown error",
                })
              )
            );
          }
        }

        controller.enqueue(
          encoder.encode(
            streamEvent({
              done: true,
              total: contactIds.length,
              succeeded,
              failed: contactIds.length - succeeded,
            })
          )
        );
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Batch research error:", error);
    return NextResponse.json(
      { error: "Failed to run batch research" },
      { status: 500 }
    );
  }
}
