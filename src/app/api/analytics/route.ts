import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const [
      totalContacts,
      groupLeaders,
      byStatus,
      bySession,
      draftedCount,
      sentCount,
    ] = await Promise.all([
      prisma.contact.count(),
      prisma.contact.count({ where: { isGroupLeader: true } }),
      prisma.contact.groupBy({
        by: ["outreachStatus"],
        _count: { id: true },
      }),
      prisma.contact.groupBy({
        by: ["relevantSessionId"],
        _count: { id: true },
      }),
      prisma.contact.count({ where: { outreachStatus: "drafted" } }),
      prisma.contact.count({ where: { outreachStatus: "sent" } }),
    ]);

    const statusCounts = Object.fromEntries(
      byStatus.map((s) => [s.outreachStatus, s._count.id])
    );
    const sessionCounts = Object.fromEntries(
      bySession
        .filter((s) => s.relevantSessionId)
        .map((s) => [s.relevantSessionId, s._count.id])
    );

    const replies = await prisma.contact.count({ where: { replied: true } });
    const registered = await prisma.contact.count({
      where: { registered: true },
    });

    return NextResponse.json({
      totalContacts,
      totalGroupLeaders: groupLeaders,
      emailsDrafted: draftedCount,
      emailsSent: sentCount,
      replies,
      registrations: registered,
      byStatus: statusCounts,
      bySession: sessionCounts,
    });
  } catch (error) {
    console.error("Error fetching analytics:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 }
    );
  }
}
