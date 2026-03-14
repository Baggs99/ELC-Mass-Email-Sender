import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  generateEmail,
  generateLinkedInMessage,
  type TemplateType,
} from "@/lib/ai";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      contactIds,
      includeLinkedIn = true,
      templateType = "warm_professional",
    } = body;

    if (!Array.isArray(contactIds) || contactIds.length === 0) {
      return NextResponse.json(
        { error: "Contact IDs array required" },
        { status: 400 }
      );
    }

    const eventMeta = await prisma.eventMetadata.findFirst();
    if (!eventMeta) {
      return NextResponse.json(
        { error: "Event metadata not found. Run db:seed." },
        { status: 500 }
      );
    }

    const results: { id: string; success: boolean; error?: string }[] = [];
    const event = {
      name: eventMeta.conferenceName,
      date: eventMeta.conferenceDate,
      location: eventMeta.location,
      address: eventMeta.address,
      description: eventMeta.generalDescription ?? "",
    };

    for (const contactId of contactIds) {
      try {
        const contact = await prisma.contact.findUnique({
          where: { id: contactId },
          include: { relevantSession: true, relevantKeynote: true },
        });
        if (!contact) {
          results.push({ id: contactId, success: false, error: "Contact not found" });
          continue;
        }

        const outreachType = contact.isGroupLeader ? "group_leader" : "individual";
        const [emailResult, linkedInMsg] = await Promise.all([
          generateEmail(
            {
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
            },
            outreachType,
            contact.relevantSession,
            contact.relevantKeynote,
            event,
            templateType as TemplateType,
            false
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
                contact.relevantSession,
                { name: event.name }
              )
            : Promise.resolve(null),
        ]);

        const fullBody =
          emailResult.emailBody +
          (emailResult.signature ? `\n\n${emailResult.signature}` : "");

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

        if (includeLinkedIn && linkedInMsg) {
          const existingLi = await prisma.message.findFirst({
            where: { contactId, channel: "linkedin" },
            orderBy: { createdAt: "desc" },
          });
          if (existingLi) {
            await prisma.message.update({
              where: { id: existingLi.id },
              data: { body: linkedInMsg, status: "draft" },
            });
          } else {
            await prisma.message.create({
              data: {
                contactId,
                messageType: outreachType,
                templateType: "linkedin",
                body: linkedInMsg,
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

        results.push({ id: contactId, success: true });
      } catch (err) {
        results.push({
          id: contactId,
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    const succeeded = results.filter((r) => r.success).length;
    return NextResponse.json({
      total: results.length,
      succeeded,
      failed: results.length - succeeded,
      results,
    });
  } catch (error) {
    console.error("Error batch generating:", error);
    const message =
      error instanceof Error ? error.message : "Failed to batch generate emails";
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
