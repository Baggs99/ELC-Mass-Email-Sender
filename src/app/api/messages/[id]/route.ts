import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const message = await prisma.message.update({
    where: { id },
    data: {
      ...(body.subject !== undefined && { subject: body.subject }),
      ...(body.body !== undefined && { body: body.body }),
      ...(body.status !== undefined && { status: body.status }),
      ...(body.sentAt !== undefined && {
        sentAt: body.sentAt ? new Date(body.sentAt) : null,
      }),
    },
  });
  return NextResponse.json(message);
}
