/**
 * Light research layer: build a short, factual personalization summary for the LLM.
 * Uses OpenAI with a conservative prompt. No scraping; no hallucination.
 */

import { openai } from "@/lib/openai/serverClient";
import type { ResolvedIdentity } from "./recipientIdentity";

export interface RecipientResearch {
  summary: string;
  bulletFacts: string[];
  personalizationAngles: string[];
  confidence: number;
}

export interface ContactForResearch {
  email: string;
  organization?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  title?: string | null;
  relevantSessionTitle?: string | null;
}

/**
 * Build a concise personalization payload for email generation.
 * If we have a resolved identity, optionally call LLM to suggest one short factual angle.
 */
export async function buildRecipientResearch(
  contact: ContactForResearch,
  resolved: ResolvedIdentity
): Promise<RecipientResearch> {
  const bulletFacts: string[] = [];
  if (resolved.title) bulletFacts.push(`Title: ${resolved.title}`);
  bulletFacts.push(`Institution: ${resolved.institution}`);

  let summary = "";
  const personalizationAngles: string[] = [];
  let confidence = resolved.confidence;

  if (resolved.confidence < 0.55) {
    summary = `Contact at ${resolved.institution}. Use a general, warm institutional greeting.`;
    return { summary, bulletFacts, personalizationAngles, confidence };
  }

  try {
    const sessionHint = contact.relevantSessionTitle
      ? ` Recommended session to tie in: ${contact.relevantSessionTitle}.`
      : "";

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You suggest ONE short, factual personalization angle for a conference invitation email.
Rules: Do NOT make up specific research, publications, or program names. Do NOT use em dashes.
If you are uncertain, say something general like "their work in education" or "their leadership at [institution]".
Output valid JSON only: { "angle": "one sentence", "confidence": 0.0 to 1.0 }`,
        },
        {
          role: "user",
          content: `Contact: ${resolved.personName}, ${resolved.title ?? "unknown title"}, ${resolved.institution}.${sessionHint}
Suggest one factual, conservative personalization sentence we can use in the email. Do not invent details.`,
        },
      ],
      temperature: 0.3,
      response_format: { type: "json_object" },
    });

    const raw = response.choices[0]?.message?.content?.trim();
    if (raw) {
      const parsed = JSON.parse(raw) as { angle?: string; confidence?: number };
      if (parsed.angle && typeof parsed.angle === "string") {
        const angle = parsed.angle.replace(/\s*[—–]\s*/g, " ").trim();
        personalizationAngles.push(angle);
        summary = angle;
        if (typeof parsed.confidence === "number") confidence = Math.min(1, Math.max(0, parsed.confidence));
      }
    }
  } catch (e) {
    console.warn("Recipient research LLM call failed:", e);
    summary = `Contact at ${resolved.institution}. Keep personalization general and warm.`;
  }

  if (!summary) summary = `Contact at ${resolved.institution}. Use one short, general personalization sentence.`;

  return { summary, bulletFacts, personalizationAngles, confidence };
}
