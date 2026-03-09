import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { suggestRelevantSession, suggestRelevantKeynote } from "@/lib/sessionRelevance";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { contactId } = body;
    if (!contactId) {
      return NextResponse.json({ error: "contactId required" }, { status: 400 });
    }

    const contact = await prisma.contact.findUnique({
      where: { id: contactId },
      include: { tags: { include: { tag: true } } },
    });
    if (!contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    const [sessions, keynotes] = await Promise.all([
      prisma.session.findMany({ select: { id: true, title: true } }),
      prisma.keynote.findMany({
        select: { id: true, speakerName: true, title: true },
      }),
    ]);

    const contactAttrs = {
      title: contact.title,
      organization: contact.organization,
      department: contact.department,
      notes: contact.notes,
      tags: contact.tags.map((t) => t.tag.name),
    };

    const sessionSuggestion = suggestRelevantSession(contactAttrs, sessions);
    const keynoteSuggestion = suggestRelevantKeynote(contactAttrs, keynotes);

    if (sessionSuggestion) {
      await prisma.contact.update({
        where: { id: contactId },
        data: { relevantSessionId: sessionSuggestion.sessionId },
      });
    }
    if (keynoteSuggestion) {
      await prisma.contact.update({
        where: { id: contactId },
        data: { relevantKeynoteId: keynoteSuggestion.keynoteId },
      });
    }

    return NextResponse.json({
      session: sessionSuggestion,
      keynote: keynoteSuggestion,
    });
  } catch (error) {
    console.error("Error suggesting session:", error);
    return NextResponse.json(
      { error: "Failed to suggest session" },
      { status: 500 }
    );
  }
}
