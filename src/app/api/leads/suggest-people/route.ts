import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import OpenAI from "openai";
import {
  LEAD_CATEGORIES,
  computeRelevanceScore,
  isGroupLeaderTitle,
} from "@/lib/leadFinder";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const ROLE_EXAMPLES = [
  "Professor of Education Policy",
  "Director of Education Innovation",
  "Special Education Researcher",
  "AI in Learning Researcher",
  "Education Program Director",
  "School Network Leader",
  "Department Chair",
  "Dean of Education",
];

export async function POST(request: NextRequest) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        { error: "OpenAI API key not configured" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { institutionOrOrg, category, limit = 5 } = body;

    const categoryConfig = category
      ? LEAD_CATEGORIES.find((c) => c.id === category)
      : LEAD_CATEGORIES[0];
    const session = await prisma.session.findFirst({
      where: categoryConfig
        ? { title: categoryConfig.sessionTitle }
        : undefined,
    });

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You suggest likely contact persons for conference outreach. Use placeholder/role-based names since we don't have real people. Each item: name (e.g. "Dept Chair" or "Director of X"), title, organization, whyGoodTarget. Mark isGroupLeader true for Director, Dean, Chair, Program Director, Executive Director, Superintendent. Return valid JSON array.`,
        },
        {
          role: "user",
          content: `For "${institutionOrOrg}" suggest ${limit} relevant roles. Category: ${categoryConfig?.label ?? "education"}. Example roles: ${ROLE_EXAMPLES.join(", ")}. Return JSON array only.`,
        },
      ],
      temperature: 0.6,
    });

    const content = response.choices[0]?.message?.content?.trim();
    if (!content) throw new Error("No response");

    let jsonStr = content;
    const m = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (m) jsonStr = m[1].trim();
    const items = JSON.parse(jsonStr);

    const created = [];
    for (const item of items) {
      const isGL = item.isGroupLeader === true || isGroupLeaderTitle(item.title);
      const score = computeRelevanceScore({
        category: categoryConfig?.id,
        region: null,
        isGroupLeader: isGL,
        organization: institutionOrOrg,
        title: item.title,
      });

      const lead = await prisma.lead.create({
        data: {
          name: item.name ?? "TBD",
          title: item.title ?? null,
          organization: institutionOrOrg,
          category: categoryConfig?.id ?? null,
          whyFit: item.whyGoodTarget ?? null,
          leadType: "person",
          suggestedSessionId: session?.id ?? null,
          suggestedOutreachType: isGL ? "group_leader" : "individual",
          isGroupLeader: isGL,
          relevanceScore: score,
          source: "ai_suggestion",
          status: "discovered",
        },
      });
      created.push(lead);
    }

    return NextResponse.json({ people: created });
  } catch (error) {
    console.error("Error suggesting people:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Suggestion failed" },
      { status: 500 }
    );
  }
}
