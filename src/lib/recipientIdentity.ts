/**
 * Person identification layer: infer likely recipient from email and organization.
 * Uses heuristics (email local part, domain) and optional LLM refinement.
 * Never hallucinates; low confidence falls back to generic greeting.
 */

export interface ResolvedIdentity {
  personName: string;
  firstName: string;
  lastName: string;
  title: string | null;
  institution: string;
  profileUrl: string | null;
  sourceType: string;
  confidence: number;
  evidence: string[];
}

export interface ContactForResolution {
  email: string;
  organization?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  title?: string | null;
}

const DOMAIN_TO_INSTITUTION: Record<string, string> = {
  "brandeis.edu": "Brandeis University",
  "hunter.cuny.edu": "Hunter College (CUNY)",
  "clarku.edu": "Clark University",
  "bridgew.edu": "Bridgewater State University",
  "westfield.ma.edu": "Westfield State University",
  "framingham.edu": "Framingham State University",
  "bu.edu": "Boston University",
  "umb.edu": "UMass Boston",
  "umass.edu": "UMass Amherst",
  "ric.edu": "Rhode Island College",
  "providence.edu": "Providence College",
  "uri.edu": "University of Rhode Island",
  "wesleyan.edu": "Wesleyan University",
  "fairfield.edu": "Fairfield University",
  "sacredheart.edu": "Sacred Heart University",
  "usj.edu": "University of Saint Joseph",
  "hartford.edu": "University of Hartford",
  "wcsu.edu": "Western Connecticut State University",
  "easternct.edu": "Eastern Connecticut State University",
  "ccsu.edu": "Central Connecticut State University",
  "mtholyoke.edu": "Mount Holyoke College",
  "brown.edu": "Brown University",
  "smith.edu": "Smith College",
  "yale.edu": "Yale University",
  "amherst.edu": "Amherst College",
  "quinnipiac.edu": "Quinnipiac University",
  "albertus.edu": "Albertus Magnus College",
  "southernct.edu": "Southern Connecticut State University",
  "fordham.edu": "Fordham University",
  "nyu.edu": "NYU",
  "columbia.edu": "Columbia University",
  "northeastern.edu": "Northeastern University",
  "uconn.edu": "University of Connecticut",
  "upenn.edu": "University of Pennsylvania",
  "harvard.edu": "Harvard University",
  "ccny.cuny.edu": "City College of New York (CUNY)",
  "cuny.edu": "CUNY",
};

function inferInstitutionFromEmail(email: string): string {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  const base = domain.replace(/^www\./, "");
  return DOMAIN_TO_INSTITUTION[base] ?? base.split(".")[0] ?? "Unknown";
}

/**
 * Parse email local part to infer first/last name.
 * e.g. jkrasner -> J. Krasner, andrea_flores -> Andrea Flores, elamboy -> E. Lamboy
 */
function parseNameFromEmailLocalPart(local: string): { firstName: string; lastName: string; confidence: number } {
  const clean = local.toLowerCase().replace(/[^a-z0-9_.-]/g, "");
  if (!clean) return { firstName: "", lastName: "", confidence: 0 };

  const parts = clean.split(/[_.-]/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0];
    const last = parts[parts.length - 1];
    const firstName = first.charAt(0).toUpperCase() + first.slice(1);
    const lastName = last.charAt(0).toUpperCase() + last.slice(1);
    return { firstName, lastName, confidence: 0.75 };
  }

  if (parts.length === 1) {
    const s = parts[0];
    if (s.length <= 2) return { firstName: s.toUpperCase(), lastName: "", confidence: 0.3 };
    const lastName = s.charAt(0).toUpperCase() + s.slice(1);
    return { firstName: s.charAt(0).toUpperCase() + ".", lastName, confidence: 0.5 };
  }

  return { firstName: "", lastName: "", confidence: 0 };
}

/**
 * Check if existing contact name looks like a generic placeholder (e.g. "Brandeis University Contact").
 */
function isGenericContactName(firstName: string, lastName: string, organization: string | null): boolean {
  const combined = `${firstName} ${lastName}`.toLowerCase();
  if (combined.includes("contact")) return true;
  if (organization && combined.includes(organization.toLowerCase().slice(0, 20))) return true;
  if (/^(university|college|school)\s+(contact|of)/i.test(combined)) return true;
  return false;
}

/**
 * Resolve the likely person behind the contact email/organization.
 * Uses heuristics only (no scraping). Optional: call OpenAI to refine name/title with low temp.
 */
export function resolveRecipientIdentity(contact: ContactForResolution): ResolvedIdentity {
  const email = contact.email?.trim() ?? "";
  const local = email.split("@")[0] ?? "";
  const organization = contact.organization?.trim() || null;
  const institution = inferInstitutionFromEmail(email);

  const evidence: string[] = [];
  let personName = "";
  let firstName = "";
  let lastName = "";
  let title: string | null = null;
  let profileUrl: string | null = null;
  let sourceType = "email_heuristic";
  let confidence = 0.5;

  const isGeneric = isGenericContactName(
    contact.firstName ?? "",
    contact.lastName ?? "",
    organization
  );

  if (isGeneric) {
    const parsed = parseNameFromEmailLocalPart(local);
    if (parsed.confidence >= 0.5) {
      firstName = parsed.firstName;
      lastName = parsed.lastName;
      personName = [firstName, lastName].filter(Boolean).join(" ");
      confidence = parsed.confidence;
      evidence.push(`Parsed name from email local part: ${local}`);
    }
  } else {
    firstName = (contact.firstName ?? "").trim();
    lastName = (contact.lastName ?? "").trim();
    personName = [firstName, lastName].filter(Boolean).join(" ") || "Unknown";
    title = contact.title?.trim() || null;
    confidence = 0.85;
    evidence.push("Using existing contact name");
  }

  if (!personName) {
    personName = organization ?? institution;
    confidence = 0.3;
    sourceType = "institution_only";
  }

  return {
    personName: personName || "There",
    firstName: firstName || "there",
    lastName,
    title,
    institution: organization || institution,
    profileUrl,
    sourceType,
    confidence,
    evidence,
  };
}
