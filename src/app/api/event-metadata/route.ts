import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const meta = await prisma.eventMetadata.findFirst({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(meta);
}

export async function PATCH(request: NextRequest) {
  const body = await request.json();
  const meta = await prisma.eventMetadata.findFirst();
  if (!meta) {
    const created = await prisma.eventMetadata.create({
      data: {
        conferenceName: body.conferenceName ?? "Yale Education Leadership Conference",
        conferenceDate: body.conferenceDate ?? "Friday, April 24",
        location: body.location ?? "Evans Hall, Yale School of Management",
        address: body.address ?? "165 Whitney Ave, New Haven, CT",
        registrationLink: body.registrationLink ?? null,
        generalDescription: body.generalDescription ?? null,
      },
    });
    return NextResponse.json(created);
  }
  const updated = await prisma.eventMetadata.update({
    where: { id: meta.id },
    data: {
      ...(body.conferenceName != null && { conferenceName: body.conferenceName }),
      ...(body.conferenceDate != null && { conferenceDate: body.conferenceDate }),
      ...(body.location != null && { location: body.location }),
      ...(body.address != null && { address: body.address }),
      ...(body.registrationLink != null && { registrationLink: body.registrationLink }),
      ...(body.generalDescription != null && { generalDescription: body.generalDescription }),
    },
  });
  return NextResponse.json(updated);
}
