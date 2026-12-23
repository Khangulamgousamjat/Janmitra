"use client";

import { InfoSection, PublicPageShell } from "@/components/layout/PublicPageShell";

export default function RtiPage() {
  return (
    <PublicPageShell
      eyebrow="Right to Information"
      title="RTI Guidance & Public Disclosure Route"
      subtitle="Information requests under the Right to Information (RTI) Act follow a dedicated official process separate from routine grievance support."
    >
      <InfoSection heading="1. Separate From Grievance Support">
        <p>
          Filing a public grievance asks a department to fix a civic or service issue. Filing an{" "}
          <strong>RTI application</strong> requests access to official records held by a public
          authority. General portal help emails cannot substitute for a formal RTI filing.
        </p>
      </InfoSection>

      <InfoSection heading="2. What Portal Records May Be Disclosable">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Aggregated department-wise grievance counts and SLA performance summaries.</li>
          <li>Published category definitions, official department scopes, and SLA target policies.</li>
          <li>Non-sensitive, anonymised workflow audit statistics where permitted by law.</li>
        </ul>
      </InfoSection>

      <InfoSection heading="3. Privacy & Mandatory Redaction">
        <p>
          Personal details of other citizens (names, mobile numbers, emails, addresses), identity
          records for sensitive/whistleblower cases, and private evidence attachments are redacted or
          exempt from disclosure in accordance with applicable statutory privacy exemptions.
        </p>
      </InfoSection>

      <InfoSection heading="4. Official Filing Channel (Production Requirement)">
        <p>
          For production deployment, the designated Public Information Officer (PIO) details, postal
          address, and official RTI portal link will be published here by the authorised{" "}
          <code>state_admin</code> or department authority. This HackFusion 4 prototype does not
          accept legal RTI applications.
        </p>
      </InfoSection>
    </PublicPageShell>
  );
}
