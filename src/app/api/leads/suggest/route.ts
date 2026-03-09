import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(request: NextRequest) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "OpenAI API key not configured" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { category, limit = 5 } = body;
    if (!category) {
      return NextResponse.json(
        { error: "category required (e.g. 'education departments in New England')" },
        { status: 400 }
      );
    }

    const [sessions, keynotes] = await Promise.all([
      prisma.session.findMany({ select: { id: true, title: true } }),
      prisma.keynote.findMany({ select: { id: true, speakerName: true } }),
    ]);

    const sessionList = sessions.map((s) => `- ${s.title}`).join("\n");
    const keynoteList = keynotes.map((k) => `- ${k.speakerName}`).join("\n");

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You suggest potential conference attendees/leads for the Yale Education Leadership Conference. Output valid JSON array. Do not make up specific people - use PLACEHOLDER names and organizations that the user can research. Each suggestion should have: name, organization, whyFit, suggestedOutreachType (individual or group_leader), suggestedSessionTitle (from the list), suggestedAngle.`,
        },
        {
          role: "user",
          content: `Category: ${category}
Limit: ${limit}

Sessions:
${sessionList}

Keynotes:
${keynoteList}

Return JSON array of ${limit} suggested leads. Use placeholder names like "Dept Chair at [University]" or "Director at [Org]" - these are research targets, not real people.`,
        },
      ],
      temperature: 0.7,
    });

    const content = response.choices[0]?.message?.content?.trim();
    if (!content) throw new Error("No response");

    let jsonStr = content;
    const m = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (m) jsonStr = m[1].trim();
    const suggestions = JSON.parse(jsonStr);

    const sessionMap = Object.fromEntries(sessions.map((s) => [s.title, s.id]));
    const created = [];
    for (const s of suggestions) {
      const sessionId = sessionMap[s.suggestedSessionTitle] ?? sessions[0]?.id;
      const lead = await prisma.lead.create({
        data: {
          name: s.name,
          organization: s.organization ?? null,
          whyFit: s.whyFit ?? null,
          suggestedOutreachType: s.suggestedOutreachType ?? "individual",
          suggestedSessionId: sessionId,
          suggestedAngle: s.suggestedAngle ?? null,
          isGroupLeader: s.suggestedOutreachType === "group_leader",
          source: "ai_suggestion",
        },
      });
      created.push(lead);
    }

    return NextResponse.json({ suggested: created });
  } catch (error) {
    console.error("Error suggesting leads:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to suggest leads" },
      { status: 500 }
    );
  }
}
