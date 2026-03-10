import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import OpenAI from "openai";
import { LEAD_CATEGORIES, computeRelevanceScore } from "@/lib/leadFinder";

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
    const { category, limit = 15 } = body;

    const categoryConfig = LEAD_CATEGORIES.find((c) => c.id === category) ?? LEAD_CATEGORIES[0];
    const session = await prisma.session.findFirst({
      where: { title: categoryConfig.sessionTitle },
    });
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 500 });
    }

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You generate lists of US universities for conference outreach. Focus on New England first, then NY and Mid-Atlantic. Return valid JSON array. Each item: name, region (e.g. "Massachusetts"), relevantDepartments (array of department names), estimatedFacultyCount (number). Use real university names.`,
        },
        {
          role: "user",
          content: `Generate ${limit} universities with strong ${categoryConfig.label} programs. Prioritize New England (CT, MA, RI, NH, VT, ME). Include: Harvard, Yale, Brown, MIT, Boston University, Boston College, Tufts, UMass Amherst, UConn, University of Vermont, Dartmouth. Add Columbia Teachers College, NYU Steinhardt if space. Return JSON array only.`,
        },
      ],
      temperature: 0.5,
    });

    const content = response.choices[0]?.message?.content?.trim();
    if (!content) throw new Error("No response");

    let jsonStr = content;
    const m = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (m) jsonStr = m[1].trim();
    const items = JSON.parse(jsonStr);

    const created = [];
    for (const item of items) {
      const isNE = ["Connecticut", "Massachusetts", "Rhode Island", "New Hampshire", "Vermont", "Maine"].some(
        (s) => (item.region ?? "").includes(s)
      );
      const score = computeRelevanceScore({
        category: categoryConfig.id,
        region: item.region,
        isGroupLeader: false,
        organization: item.name,
      });

      const lead = await prisma.lead.create({
        data: {
          name: item.name,
          organization: item.name,
          category: categoryConfig.id,
          region: item.region ?? null,
          whyFit: item.relevantDepartments
            ? `Departments: ${Array.isArray(item.relevantDepartments) ? item.relevantDepartments.join(", ") : item.relevantDepartments}. Est. ${item.estimatedFacultyCount ?? "?"} relevant faculty.`
            : null,
          leadType: "institution",
          suggestedSessionId: session.id,
          relevanceScore: score + (isNE ? 2 : 0),
          source: "ai_discovery",
          status: "discovered",
        },
      });
      created.push(lead);
    }

    return NextResponse.json({ institutions: created });
  } catch (error) {
    console.error("Error discovering universities:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Discovery failed" },
      { status: 500 }
    );
  }
}
