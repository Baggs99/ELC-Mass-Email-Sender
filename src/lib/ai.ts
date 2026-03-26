import { openai } from "@/lib/openai/serverClient";

export interface ContactForAI {
  firstName: string;
  lastName: string;
  fullName?: string | null;
  email: string;
  title?: string | null;
  organization?: string | null;
  university?: string | null;
  department?: string | null;
  notes?: string | null;
  isGroupLeader?: boolean;
  personalizedAngle?: string | null;
  /** When set, used for greeting and personalization (from research/inferred). */
  personalizationConfidence?: number | null;
  personalizationSummary?: string | null;
  inferredFirstName?: string | null;
  inferredLastName?: string | null;
  inferredTitle?: string | null;
}

/** Effective recipient info for generation (after confidence + override logic). */
export interface RecipientPersonalization {
  effectiveFirstName: string;
  greetingLabel: string;
  personalizationSentence: string | null;
  confidence: number;
}

export interface SessionForAI {
  title: string;
  description?: string | null;
}

export interface KeynoteForAI {
  speakerName: string;
  title?: string | null;
  organization?: string | null;
}

export type TemplateType =
  | "warm_professional"
  | "formal_academic"
  | "friendly_direct"
  | "group_invitation"
  | "linkedin"
  | "follow_up_reminder";

const TEMPLATE_PROMPTS: Record<TemplateType, string> = {
  warm_professional:
    "Use a warm, professional tone. Friendly but polished. Not overly formal.",
  formal_academic:
    "Use a formal, academic tone. Suitable for professors and researchers.",
  friendly_direct:
    "Use a friendly, direct tone. Conversational and approachable.",
  group_invitation:
    "Use a leadership-oriented tone. Emphasize group benefits and invitation to bring others.",
  linkedin:
    "Keep it very short (under 300 characters). Professional, warm, no spammy language.",
  follow_up_reminder:
    "Use a gentle, respectful follow-up tone. Reference prior outreach. Brief reminder.",
};

/** Compute effective greeting and personalization from contact + optional inferred/research. */
export function buildRecipientPersonalization(contact: ContactForAI): RecipientPersonalization {
  const confidence = contact.personalizationConfidence ?? 0;
  const manualAngle = contact.personalizedAngle?.trim();
  const summary = contact.personalizationSummary?.trim();

  let effectiveFirstName: string;
  let greetingLabel: string;

  if (confidence >= 0.8) {
    effectiveFirstName = contact.inferredFirstName?.trim() || contact.firstName?.trim() || "there";
    greetingLabel = effectiveFirstName === "there" ? "there" : effectiveFirstName;
  } else if (confidence >= 0.55) {
    effectiveFirstName = contact.inferredFirstName?.trim() || contact.firstName?.trim() || "there";
    greetingLabel = effectiveFirstName === "there" ? "there" : effectiveFirstName;
  } else {
    effectiveFirstName = "there";
    const org = contact.organization?.trim();
    greetingLabel = org ? `${org} team` : "there";
  }

  const personalizationSentence =
    manualAngle || (summary && confidence >= 0.55 ? summary : null);

  return {
    effectiveFirstName: effectiveFirstName || "there",
    greetingLabel,
    personalizationSentence: personalizationSentence || null,
    confidence,
  };
}

export async function generateEmail(
  contact: ContactForAI,
  outreachType: "individual" | "group_leader",
  session: SessionForAI | null,
  keynote: KeynoteForAI | null,
  eventMeta: {
    name: string;
    date: string;
    location: string;
    address: string;
    description: string;
  },
  templateType: TemplateType = "warm_professional",
  isFollowUp = false,
  recipientPersonalization?: RecipientPersonalization
): Promise<{ subjectLine: string; emailBody: string; signature: string }> {
  const personalization =
    recipientPersonalization ?? buildRecipientPersonalization(contact);

  const systemPrompt = `You are helping Dan Baglini organize the ${eventMeta.name} at Yale SOM. Generate personalized outreach emails that feel like thoughtful, personal invitations. Never spammy, salesy, or robotic. Do NOT use em dashes (use a comma or rephrase instead).`;

  const typeContext =
    outreachType === "group_leader"
      ? `This person is a GROUP LEADER who could bring multiple attendees. Use a more formal, leadership-focused tone. Emphasize how they could share this with students, staff, or their network.`
      : `This is INDIVIDUAL ATTENDEE outreach. Keep it personal and concise.`;

  const sessionContext = session
    ? `\nRelevant session to highlight: "${session.title}"${session.description ? ` - ${session.description}` : ""}`
    : "";
  const keynoteContext = keynote
    ? `\nRelevant keynote to mention: ${keynote.speakerName}${keynote.title ? ` (${keynote.title})` : ""}`
    : "";

  const greetingInstruction =
    personalization.greetingLabel === "there"
      ? 'Start with "Hi there!"'
      : personalization.greetingLabel.includes(" team")
        ? `Start with "Hi ${personalization.greetingLabel}!"`
        : `Start with "Hi ${personalization.effectiveFirstName}!"`;

  const angleContext = personalization.personalizationSentence
    ? `\nUse this EXACT personalization sentence (one sentence only): ${personalization.personalizationSentence}`
    : contact.personalizedAngle
      ? `\nPersonalized angle to use: ${contact.personalizedAngle}`
      : "\nWrite ONE short personalization sentence referencing their organization or role. Do NOT start with 'Given your role as'. Keep it natural and specific if you have context.";

  const contactContext = `
Contact: ${contact.firstName} ${contact.lastName}
Organization: ${contact.organization || "Unknown"}
Title: ${contact.title || "N/A"}
University: ${contact.university || "N/A"}
Department: ${contact.department || "N/A"}
${contact.notes ? `Notes: ${contact.notes}` : ""}
${angleContext}
${sessionContext}
${keynoteContext}
`.trim();

  const followUpNote = isFollowUp
    ? "\nThis is a FOLLOW-UP. Reference that you reached out before. Keep it brief and respectful."
    : "";

  const userPrompt = `Generate a personalized outreach email for the Yale Education Leadership Conference. ${typeContext}
${TEMPLATE_PROMPTS[templateType]}
${followUpNote}

${contactContext}

Conference: ${eventMeta.name}
Date: ${eventMeta.date}
Location: ${eventMeta.location}
Address: ${eventMeta.address}

REQUIRED STRUCTURE (follow exactly):

1. GREETING: Do NOT use "Dear". ${greetingInstruction} Always use "Hi" and always end the greeting with an exclamation point.

2. INTRODUCTION: Immediately introduce Dan and the invitation. Example: "My name is Dan Baglini and I'm part of the team organizing the Education Leadership Conference at the Yale School of Management. I'm reaching out to personally invite you to attend this year's conference on [Date] at [Location]." Use "Education Leadership Conference at the Yale School of Management" (not "Yale Education Leadership Conference").

3. PERSONALIZATION: Exactly ONE short sentence. If a specific personalization sentence was provided above, use it. Otherwise reference their organization or mission. Natural and authentic. Do NOT start with "Given your role as". Do not use em dashes.

4. CONFERENCE DESCRIPTION: One sentence. "The conference brings together educators, policymakers, nonprofit leaders, and private-sector partners to discuss practical solutions for the U.S. and the world's most pressing and complex educational challenges."

5. SESSION RECOMMENDATION: If a session is provided, do NOT say "Given your role as...". Say: "I think you'll find particular value in our session titled: '[Session Title].'" Then one sentence explaining what the session covers. If no session, briefly describe the conference program instead.

6. LINKS: Use exactly this format (plain text with arrow, no markdown [text](url)):
"You can purchase tickets here:
Ticket purchase → https://ereg.som.yale.edu/ELC-2026

You can learn more about the conference here:
More information → https://yaleeducationconference.com/"

7. CLOSING: Use exactly: "We'd love to have you there." Then "Very respectfully," (lowercase r). Do NOT include Dan's name or signature in emailBody—it will be appended automatically.

STYLE: Warm, conversational, professional. Not corporate, not robotic, not overly formal. Short paragraphs. 120–170 words. Avoid: "Given your role as", "It would be our honor", "We would be delighted". Prefer natural language.

SUBJECT LINE: You must use exactly: "Invitation to the Yale Education Leadership Conference". Do not generate any other subject line.

Respond with ONLY valid JSON (no markdown):
{
  "subjectLine": "Invitation to the Yale Education Leadership Conference",
  "emailBody": "Hi [FirstName or greeting]!\\n\\nMy name is Dan Baglini and I'm part of the team organizing the Education Leadership Conference at the Yale School of Management...\\n\\n[ONE personalization sentence]\\n\\n[Conference description]\\n\\n[Session recommendation]\\n\\n[Links exactly as specified above]\\n\\nWe'd love to have you there.\\n\\nVery respectfully,",
  "signature": "Dan Baglini\\nYale School of Management"
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.7,
  });

  const content = response.choices[0]?.message?.content?.trim();
  if (!content) throw new Error("No response from AI");

  let jsonStr = content;
  const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) jsonStr = jsonMatch[1].trim();

  const parsed = JSON.parse(jsonStr);
  const canonicalSubject = "Invitation to the Yale Education Leadership Conference";
  let emailBody = parsed.emailBody || "";
  emailBody = emailBody.replace(/\u2014/g, "-").replace(/\u2013/g, "-");
  return {
    subjectLine: canonicalSubject,
    emailBody,
    signature: parsed.signature || "Dan Baglini\nYale School of Management",
  };
}

export async function generateLinkedInMessage(
  contact: ContactForAI,
  outreachType: "individual" | "group_leader",
  session: SessionForAI | null,
  eventMeta: { name: string }
): Promise<string> {
  const systemPrompt = `Generate SHORT LinkedIn messages. Max 300 characters. Professional, warm, never spammy.`;

  const sessionHint = session ? ` Consider mentioning "${session.title}" briefly.` : "";
  const userPrompt = `Create a brief LinkedIn message for:
Name: ${contact.firstName} ${contact.lastName}
Organization: ${contact.organization || "their organization"}
${contact.title ? `Title: ${contact.title}` : ""}

Context: Inviting to ${eventMeta.name} at Yale SOM.
${outreachType === "group_leader" ? "They could bring a group." : "Individual invitation."}
${sessionHint}

Return ONLY the message text, no JSON.`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.6,
  });

  const content = response.choices[0]?.message?.content?.trim();
  return (
    content ||
    `Hi ${contact.firstName}, I'm helping organize the Yale Education Leadership Conference at Yale SOM and thought this might be relevant given your work at ${contact.organization || "your organization"}. Would love to have you join us.`
  );
}
