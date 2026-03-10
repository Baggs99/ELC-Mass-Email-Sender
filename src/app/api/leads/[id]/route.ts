import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  computeRelevanceScore,
  isGroupLeaderTitle,
} from "@/lib/leadFinder";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      suggestedSession: true,
      suggestedKeynote: true,
      tags: { include: { tag: true } },
    },
  });
  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }
  return NextResponse.json(lead);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const data: Record<string, unknown> = {};
  const scalarFields = [
    "name",
    "title",
    "organization",
    "category",
    "region",
    "whyFit",
    "suggestedAngle",
    "suggestedOutreachType",
    "suggestedSessionId",
    "suggestedKeynoteId",
    "email",
    "linkedInUrl",
    "notes",
    "source",
    "status",
  ];
  for (const f of scalarFields) {
    if (body[f] !== undefined) {
      (data as Record<string, unknown>)[f] = body[f] === "" ? null : body[f];
    }
  }
  if (body.isGroupLeader !== undefined) {
    data.isGroupLeader = body.isGroupLeader;
  }

  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  const updated = await prisma.lead.update({
    where: { id },
    data: {
      ...data,
      relevanceScore:
        body.relevanceScore !== undefined
          ? body.relevanceScore
          : computeRelevanceScore({
              category: body.category ?? lead.category,
              region: body.region ?? lead.region,
              isGroupLeader: body.isGroupLeader ?? lead.isGroupLeader,
              organization: body.organization ?? lead.organization,
              notes: body.notes ?? lead.notes,
              title: body.title ?? lead.title,
            }),
    },
    include: { suggestedSession: true, tags: { include: { tag: true } } },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.lead.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
