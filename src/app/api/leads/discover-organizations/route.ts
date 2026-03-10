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
    const { category, limit = 10 } = body;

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
          content: `You generate lists of US education organizations (nonprofits, think tanks, networks) for conference outreach. Return valid JSON array. Each item: name, type (e.g. "nonprofit", "think tank"), region, focusArea, reasonRelevant. Use real organization names when possible: EdTrust, NewSchools Venture Fund, Digital Promise, Education Reform Now, TNTP, Teach Plus, The Learning Accelerator, etc.`,
        },
        {
          role: "user",
          content: `Generate ${limit} organizations aligned with ${categoryConfig.label}. Include national orgs with Northeast presence. Prioritize New England. Return JSON array only.`,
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
          whyFit: item.reasonRelevant ?? item.focusArea ?? null,
          leadType: "organization",
          suggestedSessionId: session.id,
          relevanceScore: score,
          source: "ai_discovery",
          status: "discovered",
        },
      });
      created.push(lead);
    }

    return NextResponse.json({ organizations: created });
  } catch (error) {
    console.error("Error discovering organizations:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Discovery failed" },
      { status: 500 }
    );
  }
}
