import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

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
  isFollowUp = false
): Promise<{ subjectLine: string; emailBody: string; signature: string }> {
  const systemPrompt = `You are helping organize the ${eventMeta.name} at Yale SOM. Generate personalized outreach emails that feel genuine and human—never spammy, salesy, or robotic.`;

  const typeContext =
    outreachType === "group_leader"
      ? `This person is a GROUP LEADER who could bring multiple attendees. Use a more formal, leadership-focused tone. Emphasize how they could share this with students, staff, or their network.`
      : `This is INDIVIDUAL ATTENDEE outreach. Keep it personal and concise.`;

  const sessionContext = session
    ? `\nRelevant session to mention: "${session.title}"${session.description ? ` - ${session.description}` : ""}`
    : "";
  const keynoteContext = keynote
    ? `\nRelevant keynote to mention: ${keynote.speakerName}${keynote.title ? ` (${keynote.title})` : ""}`
    : "";
  const angleContext = contact.personalizedAngle
    ? `\nPersonalized angle to use: ${contact.personalizedAngle}`
    : "";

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

  const userPrompt = `Generate a personalized outreach email. ${typeContext}
${TEMPLATE_PROMPTS[templateType]}
${followUpNote}

${contactContext}

Conference: ${eventMeta.name}
Date: ${eventMeta.date}
Location: ${eventMeta.location}
Address: ${eventMeta.address}
Framing: ${eventMeta.description}

IMPORTANT: Reference their role, organization, AND the most relevant session or keynote when possible. Explain why they or their group would benefit.

Respond with ONLY valid JSON (no markdown):
{
  "subjectLine": "...",
  "emailBody": "Dear [FirstName],\\n\\n... (full message with greeting and sign-off, use ${contact.firstName})",
  "signature": "Dan Baglini\\nYale School of Management"
}

Keep emailBody under 200 words.`;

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
  return {
    subjectLine: parsed.subjectLine || `Invitation: ${eventMeta.name}`,
    emailBody: parsed.emailBody || "",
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
