/**
 * Lead Finder constants and scoring logic
 */

export const LEAD_CATEGORIES = [
  { id: "education_policy", label: "Education Policy Leaders", sessionTitle: "The State Government's Role in Education Policy" },
  { id: "international", label: "International / Comparative Education", sessionTitle: "What the US Can Learn from International Education" },
  { id: "ai_edtech", label: "AI and Education Technology", sessionTitle: "AI-Driven Learning: The Future of Education?" },
  { id: "neurodiversity", label: "Neurodiversity and Special Education", sessionTitle: "The Neurodivergent Classroom: Designing Learning for Every Brain" },
  { id: "cross_sector", label: "Cross-Sector Education Organizations", sessionTitle: "Filling the Gap: Cross-Sector Collaboration to Enhance K-12 Education" },
  { id: "educator_leadership", label: "Educator Leadership and Professional Development", sessionTitle: "Leading Without Leadership Titles" },
] as const;

export const LEAD_STATUSES = [
  "discovered",
  "reviewed",
  "approved",
  "added_to_contacts",
  "rejected",
] as const;

export const LEAD_STATUS_LABELS: Record<string, string> = {
  discovered: "Discovered",
  reviewed: "Reviewed",
  approved: "Approved",
  added_to_contacts: "Added to contacts",
  rejected: "Rejected",
  suggested: "Discovered", // legacy
  added: "Added to contacts", // legacy
};

export const NEW_ENGLAND_STATES = ["CT", "MA", "RI", "NH", "VT", "ME"];
export const NEW_ENGLAND_REGIONS = ["Connecticut", "Massachusetts", "Rhode Island", "New Hampshire", "Vermont", "Maine", "New England"];

const GROUP_LEADER_TITLES = [
  "director", "dean", "chair", "department chair", "program director",
  "executive director", "superintendent", "head of", "chief",
];

/**
 * Detect if a title suggests group leader potential
 */
export function isGroupLeaderTitle(title: string | null | undefined): boolean {
  if (!title) return false;
  const lower = title.toLowerCase();
  return GROUP_LEADER_TITLES.some((t) => lower.includes(t));
}

/**
 * Compute relevance score (0-9+):
 * +3 role strongly aligned with session
 * +2 located in New England
 * +2 likely group leader
 * +1 organization aligned with education
 * +1 Yale connection (if detected)
 */
export function computeRelevanceScore(params: {
  category?: string | null;
  region?: string | null;
  isGroupLeader?: boolean;
  organization?: string | null;
  notes?: string | null;
  title?: string | null;
}): number {
  let score = 0;
  const { category, region, isGroupLeader, organization, notes, title } = params;

  // +3 role/title aligned with session (having a category implies alignment)
  if (category) score += 3;

  // +2 New England
  const regionStr = `${region ?? ""} ${organization ?? ""} ${notes ?? ""}`.toLowerCase();
  if (
    NEW_ENGLAND_REGIONS.some((r) => regionStr.includes(r.toLowerCase())) ||
    regionStr.includes("new england") ||
    regionStr.includes("boston") ||
    regionStr.includes("connecticut") ||
    regionStr.includes("new haven")
  ) {
    score += 2;
  }

  // +2 group leader
  if (isGroupLeader || isGroupLeaderTitle(title)) score += 2;

  // +1 education-aligned org
  const orgStr = (organization ?? "").toLowerCase();
  if (
    orgStr.includes("education") ||
    orgStr.includes("school") ||
    orgStr.includes("university") ||
    orgStr.includes("college") ||
    orgStr.includes("edtech") ||
    orgStr.includes("learning")
  ) {
    score += 1;
  }

  // +1 Yale connection
  const allText = `${organization ?? ""} ${notes ?? ""}`.toLowerCase();
  if (allText.includes("yale") || allText.includes("som") || allText.includes("alumni")) {
    score += 1;
  }

  return score;
}

/**
 * Map score to tier
 */
export function scoreToTier(score: number): "low" | "moderate" | "high" {
  if (score >= 6) return "high";
  if (score >= 3) return "moderate";
  return "low";
}
