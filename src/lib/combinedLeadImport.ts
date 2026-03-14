/**
 * Combined lead import: column mapping and normalization for
 * ELC_Combined_Lead_Import_with_Registrant_Suppression
 */

export const COMBINED_LEAD_COLUMNS = [
  "lead_id",
  "source_list",
  "source_sheet",
  "raw_source_row",
  "contact_class",
  "outreach_type",
  "default_message_type",
  "is_group_leader",
  "organization",
  "sub_organization",
  "department_or_segment",
  "full_name",
  "first_name",
  "last_name",
  "title",
  "email_primary",
  "email_secondary",
  "city",
  "state",
  "linkedin_url",
  "grad_year",
  "notes",
  "suggested_audience_segment",
  "suggested_session",
  "data_quality",
  "needs_manual_review",
  "outreach_status",
  "do_not_contact",
  "conference_name",
  "conference_date",
  "registration_link",
  "import_ready",
  "registered_for_elc_2026",
  "registration_match_type",
  "registration_match_value",
  "registration_date",
  "suppress_outreach",
] as const;

function toBool(val: unknown): boolean {
  if (val === true || val === "true" || val === "True" || val === "1" || val === 1) return true;
  if (val === false || val === "false" || val === "False" || val === "0" || val === 0) return false;
  return false;
}

function str(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s === "" ? null : s;
}

export interface NormalizedLeadRow {
  externalLeadId: string | null;
  sourceList: string | null;
  sourceSheet: string | null;
  rawSourceRow: string | null;
  contactClass: string | null;
  outreachType: string | null;
  defaultMessageType: string | null;
  isGroupLeader: boolean;
  organization: string | null;
  subOrganization: string | null;
  departmentOrSegment: string | null;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  title: string | null;
  emailPrimary: string | null;
  emailSecondary: string | null;
  city: string | null;
  state: string | null;
  linkedinUrl: string | null;
  gradYear: string | null;
  notes: string | null;
  suggestedAudienceSegment: string | null;
  suggestedSessionTitle: string | null;
  dataQuality: string | null;
  needsManualReview: boolean;
  outreachStatus: string | null;
  doNotContact: boolean;
  conferenceName: string | null;
  conferenceDate: string | null;
  registrationLink: string | null;
  importReady: boolean;
  registeredForElc2026: boolean;
  registrationMatchType: string | null;
  registrationMatchValue: string | null;
  registrationDate: string | null;
  suppressOutreach: boolean;
}

export function normalizeLeadRow(row: Record<string, unknown>): NormalizedLeadRow {
  return {
    externalLeadId: str(row.lead_id),
    sourceList: str(row.source_list),
    sourceSheet: str(row.source_sheet),
    rawSourceRow: str(row.raw_source_row),
    contactClass: str(row.contact_class),
    outreachType: str(row.outreach_type),
    defaultMessageType: str(row.default_message_type),
    isGroupLeader: toBool(row.is_group_leader),
    organization: str(row.organization),
    subOrganization: str(row.sub_organization),
    departmentOrSegment: str(row.department_or_segment),
    fullName: str(row.full_name),
    firstName: str(row.first_name),
    lastName: str(row.last_name),
    title: str(row.title),
    emailPrimary: str(row.email_primary),
    emailSecondary: str(row.email_secondary),
    city: str(row.city),
    state: str(row.state),
    linkedinUrl: str(row.linkedin_url),
    gradYear: str(row.grad_year),
    notes: str(row.notes),
    suggestedAudienceSegment: str(row.suggested_audience_segment),
    suggestedSessionTitle: str(row.suggested_session),
    dataQuality: str(row.data_quality),
    needsManualReview: toBool(row.needs_manual_review),
    outreachStatus: str(row.outreach_status),
    doNotContact: toBool(row.do_not_contact),
    conferenceName: str(row.conference_name),
    conferenceDate: str(row.conference_date),
    registrationLink: str(row.registration_link),
    importReady: toBool(row.import_ready),
    registeredForElc2026: toBool(row.registered_for_elc_2026),
    registrationMatchType: str(row.registration_match_type),
    registrationMatchValue: str(row.registration_match_value),
    registrationDate: str(row.registration_date),
    suppressOutreach: toBool(row.suppress_outreach),
  };
}

/** Outreach-eligible: not registered, not suppressed, not do-not-contact */
export function isOutreachEligible(row: NormalizedLeadRow): boolean {
  return (
    !row.registeredForElc2026 &&
    !row.suppressOutreach &&
    !row.doNotContact
  );
}

export const AUDIENCE_SEGMENTS = [
  "alumni_network",
  "business_school_students",
  "graduate_education_programs",
  "undergraduate_education_programs",
  "nonprofit_partners",
] as const;

export const CONTACT_CLASSES = [
  "elc_alumni",
  "business_school_clubs",
  "graduate_education_programs",
  "undergraduate_education_programs",
  "local_nonprofits",
] as const;

export const MESSAGE_TYPES = ["alumni_reengagement", "group_leader_outreach"] as const;
