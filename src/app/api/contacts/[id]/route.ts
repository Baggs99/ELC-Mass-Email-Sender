import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const contact = await prisma.contact.findUnique({
      where: { id },
      include: {
        tags: { include: { tag: true } },
        relevantSession: true,
        relevantKeynote: true,
        messages: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
    if (!contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }
    return NextResponse.json(contact);
  } catch (error) {
    console.error("Error fetching contact:", error);
    return NextResponse.json(
      { error: "Failed to fetch contact" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { tagIds, ...rest } = body;

    const data: Record<string, unknown> = {
      ...(rest.firstName !== undefined && { firstName: rest.firstName }),
      ...(rest.lastName !== undefined && { lastName: rest.lastName }),
      ...(rest.fullName !== undefined && { fullName: rest.fullName }),
      ...(rest.email !== undefined && { email: rest.email }),
      ...(rest.organization !== undefined && { organization: rest.organization }),
      ...(rest.title !== undefined && { title: rest.title }),
      ...(rest.university !== undefined && { university: rest.university }),
      ...(rest.department !== undefined && { department: rest.department }),
      ...(rest.linkedInUrl !== undefined && { linkedInUrl: rest.linkedInUrl }),
      ...(rest.contactType !== undefined && { contactType: rest.contactType }),
      ...(rest.region !== undefined && { region: rest.region }),
      ...(rest.notes !== undefined && { notes: rest.notes }),
      ...(rest.source !== undefined && { source: rest.source }),
      ...(rest.outreachStatus !== undefined && { outreachStatus: rest.outreachStatus }),
      ...(rest.relevantSessionId !== undefined && {
        relevantSessionId: rest.relevantSessionId || null,
      }),
      ...(rest.relevantKeynoteId !== undefined && {
        relevantKeynoteId: rest.relevantKeynoteId || null,
      }),
      ...(rest.personalizedAngle !== undefined && {
        personalizedAngle: rest.personalizedAngle,
      }),
      ...(rest.isGroupLeader !== undefined && { isGroupLeader: rest.isGroupLeader }),
      ...(rest.replied !== undefined && { replied: rest.replied }),
      ...(rest.registered !== undefined && { registered: rest.registered }),
      ...(rest.lastContactedAt !== undefined && {
        lastContactedAt: rest.lastContactedAt ? new Date(rest.lastContactedAt) : null,
      }),
      ...(rest.responseNotes !== undefined && { responseNotes: rest.responseNotes }),
      ...(rest.suppressOutreach !== undefined && { suppressOutreach: rest.suppressOutreach }),
      ...(rest.doNotContact !== undefined && { doNotContact: rest.doNotContact }),
      ...(rest.registeredForElc2026 !== undefined && {
        registeredForElc2026: rest.registeredForElc2026,
      }),
      ...(rest.outreachStatus !== undefined && { outreachStatus: rest.outreachStatus }),
      ...(rest.sourceList !== undefined && { sourceList: rest.sourceList }),
      ...(rest.contactClass !== undefined && { contactClass: rest.contactClass }),
      ...(rest.needsManualReview !== undefined && {
        needsManualReview: rest.needsManualReview,
      }),
      ...(rest.inferredFirstName !== undefined && { inferredFirstName: rest.inferredFirstName }),
      ...(rest.inferredLastName !== undefined && { inferredLastName: rest.inferredLastName }),
      ...(rest.inferredTitle !== undefined && { inferredTitle: rest.inferredTitle }),
      ...(rest.inferredProfileUrl !== undefined && { inferredProfileUrl: rest.inferredProfileUrl }),
      ...(rest.personalizationConfidence !== undefined && {
        personalizationConfidence: rest.personalizationConfidence,
      }),
      ...(rest.personalizationSummary !== undefined && {
        personalizationSummary: rest.personalizationSummary,
      }),
      ...(rest.personalizationSource !== undefined && {
        personalizationSource: rest.personalizationSource,
      }),
      ...(rest.clearInferred === true && {
        inferredFirstName: null,
        inferredLastName: null,
        inferredTitle: null,
        inferredProfileUrl: null,
        personalizationConfidence: null,
        personalizationSummary: null,
        personalizationSource: null,
      }),
    };

    if (tagIds !== undefined && Array.isArray(tagIds)) {
      await prisma.contactTag.deleteMany({ where: { contactId: id } });
      if (tagIds.length > 0) {
        await prisma.contactTag.createMany({
          data: tagIds.map((tagId: string) => ({ contactId: id, tagId })),
        });
      }
    }

    const contact = await prisma.contact.update({
      where: { id },
      data,
      include: { tags: { include: { tag: true } }, relevantSession: true, relevantKeynote: true },
    });

    return NextResponse.json(contact);
  } catch (error) {
    console.error("Error updating contact:", error);
    return NextResponse.json(
      { error: "Failed to update contact" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.contact.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting contact:", error);
    return NextResponse.json(
      { error: "Failed to delete contact" },
      { status: 500 }
    );
  }
}
