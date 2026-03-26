import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { resolveRecipientIdentity } from "@/lib/recipientIdentity";
import { buildRecipientResearch } from "@/lib/recipientResearch";

/**
 * POST: Research recipient for this contact (resolve identity + build personalization summary).
 * Saves inferred fields to the contact and returns the result.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const contact = await prisma.contact.findUnique({
      where: { id },
      include: { relevantSession: true },
    });

    if (!contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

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
      where: { id },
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

    return NextResponse.json({
      identity: resolved,
      research,
      confidence,
    });
  } catch (error) {
    console.error("Research recipient error:", error);
    return NextResponse.json(
      { error: "Failed to research recipient" },
      { status: 500 }
    );
  }
}
