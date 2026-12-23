"use client";

import { InfoSection, PublicPageShell } from "@/components/layout/PublicPageShell";

export default function PrivacyPage() {
  return (
    <PublicPageShell
      eyebrow="Privacy Policy"
      title="Data Protection & Privacy Notice"
      subtitle="Built with data minimization, purpose limitation, and identity-protection principles aligned with India's Digital Personal Data Protection (DPDP) Act."
    >
      <InfoSection heading="1. What Information Is Collected">
        <p>
          JanMitra AI collects only the details required to route, investigate, and respond to a
          public grievance:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Contact details (mobile number and email address) for receipts and updates.</li>
          <li>Issue location, department/category context, and complaint description or transcript.</li>
          <li>Optional evidence files (photos, MP4 videos, PDFs) voluntarily attached by the user.</li>
          <li>Optional account profile credentials for registered citizens and authorised staff.</li>
        </ul>
      </InfoSection>

      <InfoSection heading="2. Sensitive Cases & Identity Hiding">
        <p>
          Categories flagged as sensitive — including women and child safety, harassment, threats,
          and critical hazards — trigger <strong>identity-hiding controls</strong> and mandatory
          human review. Public tracking endpoints never return complainant names, phone numbers,
          emails, or private evidence attachments.
        </p>
      </InfoSection>

      <InfoSection heading="3. Browser Storage & Authentication Safety">
        <p>
          This web portal stores <strong>zero authentication tokens, passwords, or OTPs</strong> in{" "}
          <code>localStorage</code> or <code>sessionStorage</code>. Only two non-sensitive UI
          preferences are saved locally: your selected theme color (
          <code>janmitra_theme_v1</code>) and language choice (<code>janmitra_locale_v1</code>).
        </p>
      </InfoSection>

      <InfoSection heading="4. Evidence Security & Access Control">
        <p>
          Uploaded evidence files are stored privately, validated for file type, scanned for
          malware, and accessed only through short-lived authorised server-mediated routes. Every
          privileged view of citizen records is designed to emit an immutable audit trail event.
        </p>
      </InfoSection>

      <InfoSection heading="5. Prototype & Synthetic Data Notice">
        <p>
          During HackFusion 4 evaluation, preloaded department directories, categories, and
          historical grievances are synthetic reference records (<code>SYNTHETIC_DEMO</code>) with
          non-deliverable <code>.invalid</code> mock addresses. Production retention periods and
          legal data-fiduciary notices must be formally approved prior to live government launch.
        </p>
      </InfoSection>
    </PublicPageShell>
  );
}
