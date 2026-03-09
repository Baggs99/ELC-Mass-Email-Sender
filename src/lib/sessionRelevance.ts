/**
 * Maps contact attributes to the most relevant session or keynote.
 * Used for personalization logic.
 */

export const SESSION_MAPPING: Record<
  string,
  { sessionTitle: string; keywords: string[] }
> = {
  "session-state-policy": {
    sessionTitle: "The State Government's Role in Education Policy",
    keywords: ["policy", "state", "government", "legislation", "equity", "k-12 systems"],
  },
  "session-international": {
    sessionTitle: "What the US Can Learn from International Education",
    keywords: ["international", "comparative", "global", "world"],
  },
  "session-ai": {
    sessionTitle: "AI-Driven Learning: The Future of Education?",
    keywords: ["ai", "edtech", "technology", "machine learning", "digital"],
  },
  "session-neurodivergent": {
    sessionTitle: "The Neurodivergent Classroom: Designing Learning for Every Brain",
    keywords: ["neurodivergent", "special education", "inclusive", "adhd", "autism", "learning differences"],
  },
  "session-cross-sector": {
    sessionTitle: "Filling the Gap: Cross-Sector Collaboration to Enhance K-12 Education",
    keywords: ["nonprofit", "cross-sector", "collaboration", "partnership", "systems"],
  },
  "session-leading": {
    sessionTitle: "Leading Without Leadership Titles",
    keywords: ["educator", "teacher", "advocate", "leadership", "development", "emerging leader"],
  },
};

export const KEYNOTE_MAPPING: Record<string, { name: string; keywords: string[] }> = {
  luberoff: { name: "Eli Luberoff (Desmos CEO)", keywords: ["math", "edtech", "desmos", "technology"] },
  morgan: { name: "Dr. Warren G. Morgan II (Cleveland Metro Schools CEO)", keywords: ["district", "urban", "school", "ceo", "systems"] },
};

export interface ContactAttributes {
  title?: string | null;
  organization?: string | null;
  department?: string | null;
  notes?: string | null;
  tags?: string[];
}

/**
 * Suggests the most relevant session based on contact attributes.
 * Returns session ID (for lookup) and title.
 */
export function suggestRelevantSession(
  contact: ContactAttributes,
  sessions: { id: string; title: string }[]
): { sessionId: string; sessionTitle: string } | null {
  const searchText = [
    contact.title,
    contact.organization,
    contact.department,
    contact.notes,
    ...(contact.tags ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!searchText) return null;

  let bestMatch: { id: string; title: string; score: number } | null = null;

  for (const session of sessions) {
    const mapping = Object.entries(SESSION_MAPPING).find(
      ([, v]) => v.sessionTitle === session.title
    );
    if (!mapping) continue;

    const [, config] = mapping;
    const score = config.keywords.filter((kw) =>
      searchText.includes(kw.toLowerCase())
    ).length;

    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { id: session.id, title: session.title, score };
    }
  }

  if (!bestMatch) {
    // Default: policy/international/leading are broad fits
    const defaultSession = sessions.find(
      (s) =>
        s.title.includes("Leading Without") || s.title.includes("International")
    );
    if (defaultSession) {
      return { sessionId: defaultSession.id, sessionTitle: defaultSession.title };
    }
  }

  return bestMatch
    ? { sessionId: bestMatch.id, sessionTitle: bestMatch.title }
    : null;
}

/**
 * Suggests the most relevant keynote.
 */
export function suggestRelevantKeynote(
  contact: ContactAttributes,
  keynotes: { id: string; speakerName: string; title: string | null }[]
): { keynoteId: string; keynoteName: string } | null {
  const searchText = [
    contact.title,
    contact.organization,
    contact.department,
    contact.notes,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!searchText) return null;

  for (const keynote of keynotes) {
    const lower = `${keynote.speakerName} ${keynote.title ?? ""}`.toLowerCase();
    if (
      searchText.includes("edtech") ||
      searchText.includes("math") ||
      searchText.includes("tech")
    ) {
      if (keynote.speakerName.includes("Luberoff"))
        return { keynoteId: keynote.id, keynoteName: keynote.speakerName };
    }
    if (
      searchText.includes("district") ||
      searchText.includes("urban") ||
      searchText.includes("school") ||
      searchText.includes("ceo")
    ) {
      if (keynote.speakerName.includes("Morgan"))
        return { keynoteId: keynote.id, keynoteName: keynote.speakerName };
    }
  }

  return null;
}
