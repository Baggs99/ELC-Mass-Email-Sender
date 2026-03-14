export const STATUS_OPTIONS = [
  "not_contacted",
  "drafted",
  "sent",
  "replied",
  "interested",
  "registered",
  "Registered - Suppress",
  "group_follow_up_needed",
  "do_not_contact",
] as const;

export const STATUS_LABELS: Record<string, string> = {
  not_contacted: "Not Contacted",
  drafted: "Drafted",
  sent: "Sent",
  replied: "Replied",
  interested: "Interested",
  registered: "Registered",
  "Registered - Suppress": "Registered – Suppress",
  group_follow_up_needed: "Group Follow-Up Needed",
  do_not_contact: "Do Not Contact",
};

export const OUTREACH_TYPES = {
  individual: "Individual Attendee",
  group_leader: "Group Leader",
} as const;

export const MESSAGE_TEMPLATES = {
  warm_professional: "Warm professional",
  formal_academic: "Formal academic",
  friendly_direct: "Friendly direct",
  group_invitation: "Group invitation",
  linkedin: "Short LinkedIn message",
  follow_up_reminder: "Follow-up reminder",
} as const;

export const SUGGESTED_TAG_NAMES = [
  "Higher Ed",
  "K-12",
  "Policy",
  "AI / EdTech",
  "Neurodiversity",
  "Nonprofit",
  "New England",
  "Yale-adjacent",
  "Alumni",
  "Group Leader",
] as const;
