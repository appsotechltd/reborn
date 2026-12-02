/**
 * Contact details for the privacy policy and account deletion pages (also linked from
 * the Google Play listing). Set CONTACT_EMAIL on the web service to show an address.
 */
export function contactEmail(): string {
  return (process.env.CONTACT_EMAIL || "").trim();
}

export const POLICY_UPDATED = "2 December 2026";
