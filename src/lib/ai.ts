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
  const systemPrompt = `You are helping Dan Baglini organize the ${eventMeta.name} at Yale SOM. Generate personalized outreach emails that feel like thoughtful, personal invitations—never spammy, salesy, or robotic.`;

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

  const userPrompt = `Generate a personalized outreach email that invites the recipient to the Yale Education Leadership Conference. ${typeContext}
${TEMPLATE_PROMPTS[templateType]}
${followUpNote}

${contactContext}

Conference: ${eventMeta.name}
Date: ${eventMeta.date}
Location: ${eventMeta.location}
Address: ${eventMeta.address}
Description: ${eventMeta.description}

EMAIL STRUCTURE (follow this order exactly):

1. INTRODUCTION: Start with "Dear Dr. [LastName]," (or "Dear [FirstName]," if a doctor title is not appropriate). Then introduce Dan Baglini and invite them to the conference in 2-3 sentences. When you say "Yale School of Management" in the same sentence, drop "Yale" from the conference name to avoid repetition—use "Education Leadership Conference at the Yale School of Management" not "Yale Education Leadership Conference at the Yale School of Management." Example: "My name is Dan Baglini and I'm part of the team organizing the Education Leadership Conference at the Yale School of Management. I'm reaching out to personally invite you to attend this year's conference on [Date] at [Location]."

2. PERSONALIZATION SENTENCE: Add exactly ONE short sentence that references the recipient's organization, role, or work. It should feel natural and authentic. Examples: "I came across the work [Organization] is doing and thought this discussion might resonate with your work." or "Given your leadership at [Organization], I thought you might enjoy connecting with others thinking about similar challenges in K–12 education."

3. CONFERENCE DESCRIPTION: One brief sentence describing what the conference offers. Example: "The conference brings together educators, policymakers, nonprofit leaders, and private-sector partners to discuss practical solutions for improving K–12 education systems."

4. SESSION HIGHLIGHT: If a relevant session is provided, introduce it. Example: "Given your role as [Title] at [Organization], I thought you might find particular value in our session titled: '[Session Title].' Briefly explain what the session covers (1-2 sentences). If no session is provided, briefly describe the conference program or key themes instead.

5. CALL TO ACTION: Provide links clearly. Use exactly this format:
"You can purchase tickets here:
Ticket purchase → https://ereg.som.yale.edu/ELC-2026

You can learn more about the conference here:
More information → https://yaleeducationconference.com/"

6. CLOSING: Strong, welcoming close. Do NOT use "I hope you might be able to join us"—it's weak. Use something confident and warm instead. Examples: "We'd love to have you there." / "I hope to see you there." / "It would be a pleasure to welcome you to Evans Hall." / "Looking forward to the possibility of welcoming you." End with "Very respectfully,"

IMPORTANT:
- Do NOT include Dan's name or signature in emailBody—it will be appended automatically. End emailBody with "Very respectfully," only.
- Use "Very respectfully," (lowercase 'r') not "Very Respectfully".
- Keep the email 120–180 words. Short paragraphs. Warm, professional, personal-invitation tone. Avoid corporate marketing language.
- Use available variables: FirstName, LastName, Organization, Role, SessionTitle where natural.

Respond with ONLY valid JSON (no markdown):
{
  "subjectLine": "...",
  "emailBody": "Dear Dr. [LastName],\\n\\nMy name is Dan Baglini and I'm part of the team organizing the Education Leadership Conference at the Yale School of Management...\\n\\n[ONE personalization sentence]\\n\\n[Conference description]\\n\\n[Session highlight]\\n\\n[Links as specified]\\n\\n[Strong closing—e.g. We'd love to have you there.]\\n\\nVery respectfully,",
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
