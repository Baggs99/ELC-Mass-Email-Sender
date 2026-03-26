import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  generateEmail,
  generateLinkedInMessage,
  buildRecipientPersonalization,
  type TemplateType,
} from "@/lib/ai";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      contactId,
      includeLinkedIn = false,
      templateType = "warm_professional",
      isFollowUp = false,
    } = body;

    if (!contactId) {
      return NextResponse.json(
        { error: "Contact ID required" },
        { status: 400 }
      );
    }

    const contact = await prisma.contact.findUnique({
      where: { id: contactId },
      include: {
        relevantSession: true,
        relevantKeynote: true,
      },
    });

    if (!contact) {
      return NextResponse.json(
        { error: "Contact not found" },
        { status: 404 }
      );
    }

    const eventMeta = await prisma.eventMetadata.findFirst();
    if (!eventMeta) {
      return NextResponse.json(
        { error: "Event metadata not found. Run db:seed." },
        { status: 500 }
      );
    }

    const outreachType = contact.isGroupLeader ? "group_leader" : "individual";
    const session = contact.relevantSession;
    const keynote = contact.relevantKeynote;

    const contactForAI = {
      firstName: contact.firstName,
      lastName: contact.lastName,
      fullName: contact.fullName,
      email: contact.email,
      title: contact.title,
      organization: contact.organization,
      university: contact.university,
      department: contact.department,
      notes: contact.notes,
      isGroupLeader: contact.isGroupLeader,
      personalizedAngle: contact.personalizedAngle,
      personalizationConfidence: contact.personalizationConfidence,
      personalizationSummary: contact.personalizationSummary,
      inferredFirstName: contact.inferredFirstName,
      inferredLastName: contact.inferredLastName,
      inferredTitle: contact.inferredTitle,
    };

    const recipientPersonalization = buildRecipientPersonalization(contactForAI);

    const [emailResult, linkedInMessage] = await Promise.all([
      generateEmail(
        contactForAI,
        outreachType,
        session,
        keynote,
        {
          name: eventMeta.conferenceName,
          date: eventMeta.conferenceDate,
          location: eventMeta.location,
          address: eventMeta.address,
          description: eventMeta.generalDescription ?? "",
        },
        templateType as TemplateType,
        isFollowUp,
        recipientPersonalization
      ),
      includeLinkedIn
        ? generateLinkedInMessage(
            {
              firstName: contact.firstName,
              lastName: contact.lastName,
              email: contact.email,
              organization: contact.organization,
              title: contact.title,
            },
            outreachType,
            session,
            { name: eventMeta.conferenceName }
          )
        : Promise.resolve(null),
    ]);

    const fullBody = emailResult.emailBody + (emailResult.signature ? `\n\n${emailResult.signature}` : "");

    const existing = await prisma.message.findFirst({
      where: { contactId, channel: "email" },
      orderBy: { createdAt: "desc" },
    });

    if (existing) {
      await prisma.message.update({
        where: { id: existing.id },
        data: {
          subject: emailResult.subjectLine,
          body: fullBody,
          templateType: templateType as string,
          status: "draft",
        },
      });
    } else {
      await prisma.message.create({
        data: {
          contactId,
          messageType: outreachType,
          templateType: templateType as string,
          subject: emailResult.subjectLine,
          body: fullBody,
          channel: "email",
          status: "draft",
        },
      });
    }

    if (includeLinkedIn && linkedInMessage) {
      const existingLi = await prisma.message.findFirst({
        where: { contactId, channel: "linkedin" },
        orderBy: { createdAt: "desc" },
      });
      if (existingLi) {
        await prisma.message.update({
          where: { id: existingLi.id },
          data: { body: linkedInMessage, status: "draft" },
        });
      } else {
        await prisma.message.create({
          data: {
            contactId,
            messageType: outreachType,
            templateType: "linkedin",
            body: linkedInMessage,
            channel: "linkedin",
            status: "draft",
          },
        });
      }
    }

    await prisma.contact.update({
      where: { id: contactId },
      data: { outreachStatus: "drafted" },
    });

    return NextResponse.json({
      subjectLine: emailResult.subjectLine,
      emailBody: fullBody,
      linkedInMessage: linkedInMessage ?? undefined,
    });
  } catch (error) {
    console.error("Error generating email:", error);
    const message =
      error instanceof Error ? error.message : "Failed to generate email";
    const isConfigError =
      message.includes("OPENAI_API_KEY") || message.includes("401");
    return NextResponse.json(
      {
        error: isConfigError
          ? "OpenAI is not configured. Add OPENAI_API_KEY to .env and restart the server. Get a key at https://platform.openai.com/api-keys"
          : message,
      },
      { status: 500 }
    );
  }
}
