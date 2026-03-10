import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const status = request.nextUrl.searchParams.get("status");
  const leadType = request.nextUrl.searchParams.get("leadType");
  const where: Record<string, string> = {};
  if (status) where.status = status;
  if (leadType) where.leadType = leadType;
  const leads = await prisma.lead.findMany({
    where: Object.keys(where).length ? where : undefined,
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
    title,
    organization,
    category,
    region,
    whyFit,
    leadType = "person",
    suggestedOutreachType,
    suggestedSessionId,
    suggestedKeynoteId,
    suggestedAngle,
    isGroupLeader = false,
    relevanceScore,
    email,
    linkedInUrl,
    notes,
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
      title: title || null,
      organization: organization || null,
      category: category || null,
      region: region || null,
      whyFit: whyFit || null,
      leadType: leadType || "person",
      suggestedOutreachType: suggestedOutreachType || null,
      suggestedSessionId: suggestedSessionId || null,
      suggestedKeynoteId: suggestedKeynoteId || null,
      suggestedAngle: suggestedAngle || null,
      isGroupLeader: Boolean(isGroupLeader),
      relevanceScore: relevanceScore ?? null,
      email: email || null,
      linkedInUrl: linkedInUrl || null,
      notes: notes || null,
      source: source || "manual",
      tags:
        tagIds.length > 0
          ? { create: tagIds.map((tagId: string) => ({ tagId })) }
          : undefined,
    },
  });
  return NextResponse.json(lead);
}
