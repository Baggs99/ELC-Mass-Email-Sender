import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { email } = body; // Required when converting - lead may not have email
  if (!email) {
    return NextResponse.json(
      { error: "Email required to convert lead to contact" },
      { status: 400 }
    );
  }

  const lead = await prisma.lead.findUnique({
    where: { id },
    include: { tags: true },
  });
  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  const nameParts = lead.name.split(" ");
  const firstName = nameParts[0] ?? lead.name;
  const lastName = nameParts.slice(1).join(" ") || firstName;

  const contact = await prisma.contact.create({
    data: {
      firstName,
      lastName,
      fullName: lead.name,
      email,
      organization: lead.organization,
      relevantSessionId: lead.suggestedSessionId,
      relevantKeynoteId: lead.suggestedKeynoteId,
      personalizedAngle: lead.suggestedAngle,
      isGroupLeader: lead.isGroupLeader,
      source: `lead:${lead.source}`,
      tags:
        lead.tags.length > 0
          ? { create: lead.tags.map((t) => ({ tagId: t.tagId })) }
          : undefined,
    },
  });

  await prisma.lead.update({
    where: { id },
    data: { status: "added" },
  });

  return NextResponse.json({ contact, lead });
}
