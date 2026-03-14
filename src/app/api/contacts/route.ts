import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const organization = searchParams.get("organization");
    const status = searchParams.get("status");
    const tag = searchParams.get("tag");
    const sessionId = searchParams.get("sessionId");
    const isGroupLeader = searchParams.get("isGroupLeader");
    const sourceList = searchParams.get("sourceList");
    const contactClass = searchParams.get("contactClass");
    const outreachType = searchParams.get("outreachType");
    const needsManualReview = searchParams.get("needsManualReview");
    const suggestedAudienceSegment = searchParams.get("suggestedAudienceSegment");
    const suggestedSession = searchParams.get("suggestedSession");
    const outreachStatus = searchParams.get("outreachStatus");
    const registeredForElc2026 = searchParams.get("registeredForElc2026");
    const suppressOutreach = searchParams.get("suppressOutreach");
    const doNotContact = searchParams.get("doNotContact");
    const outreachEligible = searchParams.get("outreachEligible");

    const where: Record<string, unknown> = {};
    if (organization) where.organization = organization;
    if (status) where.outreachStatus = status;
    if (sessionId) where.relevantSessionId = sessionId;
    if (isGroupLeader === "true") where.isGroupLeader = true;
    if (isGroupLeader === "false") where.isGroupLeader = false;
    if (sourceList) where.sourceList = sourceList;
    if (contactClass) where.contactClass = contactClass;
    if (outreachType) where.outreachType = outreachType;
    if (needsManualReview === "true") where.needsManualReview = true;
    if (needsManualReview === "false") where.needsManualReview = false;
    if (suggestedAudienceSegment) where.suggestedAudienceSegment = suggestedAudienceSegment;
    if (suggestedSession) where.suggestedSessionTitle = suggestedSession;
    if (outreachStatus) where.outreachStatus = outreachStatus;
    if (registeredForElc2026 === "true") where.registeredForElc2026 = true;
    if (registeredForElc2026 === "false") where.registeredForElc2026 = false;
    if (suppressOutreach === "true") where.suppressOutreach = true;
    if (suppressOutreach === "false") where.suppressOutreach = false;
    if (doNotContact === "true") where.doNotContact = true;
    if (doNotContact === "false") where.doNotContact = false;
    if (outreachEligible === "true") {
      where.registeredForElc2026 = false;
      where.suppressOutreach = false;
      where.doNotContact = false;
    }
    if (tag) {
      where.tags = {
        some: { tag: { name: tag } },
      };
    }

    const contacts = await prisma.contact.findMany({
      where: Object.keys(where).length ? where : undefined,
      include: {
        tags: { include: { tag: true } },
        relevantSession: true,
        relevantKeynote: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(contacts);
  } catch (error) {
    console.error("Error fetching contacts:", error);
    return NextResponse.json(
      { error: "Failed to fetch contacts" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      firstName,
      lastName,
      fullName,
      email,
      organization,
      title,
      university,
      department,
      linkedInUrl,
      contactType,
      region,
      notes,
      source,
      isGroupLeader = false,
      tagIds = [],
    } = body;

    if (!firstName || !lastName || !email) {
      return NextResponse.json(
        { error: "First name, last name, and email are required" },
        { status: 400 }
      );
    }

    const contact = await prisma.contact.create({
      data: {
        firstName,
        lastName,
        fullName: fullName || `${firstName} ${lastName}`,
        email,
        organization: organization || null,
        title: title || null,
        university: university || null,
        department: department || null,
        linkedInUrl: linkedInUrl || null,
        contactType: contactType || null,
        region: region || null,
        notes: notes || null,
        source: source || null,
        isGroupLeader: Boolean(isGroupLeader),
        tags:
          tagIds.length > 0
            ? { create: tagIds.map((tagId: string) => ({ tagId })) }
            : undefined,
      },
    });

    return NextResponse.json(contact);
  } catch (error) {
    console.error("Error creating contact:", error);
    return NextResponse.json(
      { error: "Failed to create contact" },
      { status: 500 }
    );
  }
}
