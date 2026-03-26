import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Status rank — higher = more advanced in the outreach lifecycle
const STATUS_RANK: Record<string, number> = {
  registered: 9,
  "Registered - Suppress": 8,
  interested: 7,
  replied: 6,
  sent: 5,
  group_follow_up_needed: 4,
  drafted: 3,
  not_contacted: 2,
  do_not_contact: 1,
};

function rankStatus(status: string): number {
  return STATUS_RANK[status] ?? 0;
}

export async function POST() {
  try {
    const allContacts = await prisma.contact.findMany({
      include: {
        tags: true,
        messages: true,
      },
    });

    // Group by normalised name + email
    const groups = new Map<string, typeof allContacts>();
    for (const contact of allContacts) {
      const key = `${contact.firstName.trim().toLowerCase()}|${contact.lastName.trim().toLowerCase()}|${contact.email.trim().toLowerCase()}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(contact);
    }

    let mergedCount = 0;
    let removedCount = 0;

    for (const group of groups.values()) {
      if (group.length < 2) continue;

      // Sort: highest status first, then most messages, then most recently updated
      group.sort((a, b) => {
        const statusDiff = rankStatus(b.outreachStatus) - rankStatus(a.outreachStatus);
        if (statusDiff !== 0) return statusDiff;
        const msgDiff = b.messages.length - a.messages.length;
        if (msgDiff !== 0) return msgDiff;
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      });

      const [winner, ...losers] = group;

      // Determine the most-advanced status across the whole group
      const bestStatus = group.reduce<string>((best, c) => {
        return rankStatus(c.outreachStatus) > rankStatus(best)
          ? c.outreachStatus
          : best;
      }, winner.outreachStatus);

      // Determine the most recent lastContactedAt across the group
      const allContactedDates = group
        .map((c) => c.lastContactedAt)
        .filter((d): d is Date => d !== null);
      const bestLastContactedAt =
        allContactedDates.length > 0
          ? new Date(Math.max(...allContactedDates.map((d) => d.getTime())))
          : winner.lastContactedAt;

      // Collect merged boolean flags
      const anyReplied = group.some((c) => c.replied);
      const anyRegistered = group.some((c) => c.registered);
      const anyRegisteredForElc2026 = group.some((c) => c.registeredForElc2026);
      const anySuppressOutreach = group.some((c) => c.suppressOutreach);
      const anyDoNotContact = group.some((c) => c.doNotContact);
      const anyIsGroupLeader = group.some((c) => c.isGroupLeader);

      // Fill nullable text fields from losers if winner has nulls
      const firstNonNull = <T>(field: keyof (typeof winner)): T | null => {
        for (const c of group) {
          const val = c[field];
          if (val !== null && val !== undefined && val !== "") return val as T;
        }
        return null;
      };

      // Collect all existing tag IDs already on winner
      const winnerTagIds = new Set(winner.tags.map((t) => t.tagId));

      // Re-assign messages and tags from each loser to the winner
      for (const loser of losers) {
        // Move messages
        if (loser.messages.length > 0) {
          await prisma.message.updateMany({
            where: { contactId: loser.id },
            data: { contactId: winner.id },
          });
        }

        // Merge tags not already on winner
        for (const lt of loser.tags) {
          if (!winnerTagIds.has(lt.tagId)) {
            await prisma.contactTag.create({
              data: { contactId: winner.id, tagId: lt.tagId },
            });
            winnerTagIds.add(lt.tagId);
          }
        }

        // Delete the loser (cascade removes its ContactTag rows)
        await prisma.contact.delete({ where: { id: loser.id } });
        removedCount++;
      }

      // Update winner with merged data
      await prisma.contact.update({
        where: { id: winner.id },
        data: {
          outreachStatus: bestStatus,
          lastContactedAt: bestLastContactedAt,
          replied: anyReplied,
          registered: anyRegistered,
          registeredForElc2026: anyRegisteredForElc2026,
          suppressOutreach: anySuppressOutreach,
          doNotContact: anyDoNotContact,
          isGroupLeader: anyIsGroupLeader,
          // Fill in any missing text fields from the group
          title: winner.title || firstNonNull("title"),
          organization: winner.organization || firstNonNull("organization"),
          university: winner.university || firstNonNull("university"),
          department: winner.department || firstNonNull("department"),
          linkedInUrl: winner.linkedInUrl || firstNonNull("linkedInUrl"),
          notes: winner.notes || firstNonNull("notes"),
          region: winner.region || firstNonNull("region"),
          personalizedAngle:
            winner.personalizedAngle || firstNonNull("personalizedAngle"),
          responseNotes: winner.responseNotes || firstNonNull("responseNotes"),
        },
      });

      mergedCount++;
    }

    return NextResponse.json({
      merged: mergedCount,
      removed: removedCount,
      message:
        mergedCount === 0
          ? "No duplicate contacts found."
          : `Merged ${mergedCount} duplicate group${mergedCount !== 1 ? "s" : ""}, removed ${removedCount} duplicate record${removedCount !== 1 ? "s" : ""}.`,
    });
  } catch (error) {
    console.error("Deduplication error:", error);
    return NextResponse.json(
      { error: "Failed to deduplicate contacts" },
      { status: 500 }
    );
  }
}
