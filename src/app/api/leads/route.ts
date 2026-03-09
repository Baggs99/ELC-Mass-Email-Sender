import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const status = request.nextUrl.searchParams.get("status");
  const where = status ? { status } : undefined;
  const leads = await prisma.lead.findMany({
    where,
    include: {
      suggestedSession: true,
      suggestedKeynote: true,
      tags: { include: { tag: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(leads);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const {
    name,
    organization,
    whyFit,
    suggestedOutreachType,
    suggestedSessionId,
    suggestedKeynoteId,
    suggestedAngle,
    isGroupLeader = false,
    source = "manual",
    tagIds = [],
  } = body;

  if (!name) {
    return NextResponse.json(
      { error: "Name is required" },
      { status: 400 }
    );
  }

  const lead = await prisma.lead.create({
    data: {
      name,
      organization: organization || null,
      whyFit: whyFit || null,
      suggestedOutreachType: suggestedOutreachType || null,
      suggestedSessionId: suggestedSessionId || null,
      suggestedKeynoteId: suggestedKeynoteId || null,
      suggestedAngle: suggestedAngle || null,
      isGroupLeader: Boolean(isGroupLeader),
      source: source || "manual",
      tags:
        tagIds.length > 0
          ? { create: tagIds.map((tagId: string) => ({ tagId })) }
          : undefined,
    },
  });
  return NextResponse.json(lead);
}
