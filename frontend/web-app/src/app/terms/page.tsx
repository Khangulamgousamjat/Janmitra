"use client";

import { InfoSection, PublicPageShell } from "@/components/layout/PublicPageShell";

export default function TermsPage() {
  return (
    <PublicPageShell
      eyebrow="Terms of Use"
      title="Portal Terms, Declarations & Disclaimer"
      subtitle="Clear rules governing grievance submissions, AI-assisted drafting, and the prototype status of JanMitra AI."
    >
      <InfoSection heading="1. Three Mandatory Citizen Declarations">
        <p>
          Before any grievance (Guest or Registered Citizen) can be officially submitted, the filer
          must review the AI-assisted summary and explicitly accept three declarations:
        </p>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>The facts stated in the complaint are accurate to the best of the filer&apos;s knowledge.</li>
          <li>
            No forged media, malicious files, or abusive content is knowingly uploaded as evidence.
          </li>
          <li>
            The filer understands that AI suggestions are advisory drafts and official resolution
            decisions are made by authorised human officers.
          </li>
        </ol>
      </InfoSection>

      <InfoSection heading="2. Responsible Use & Misuse Warning">
        <p>
          Automated spam, repeated abusive submissions, or attempts to bypass security controls or
          access another citizen&apos;s records may be blocked, rate-limited, and logged for
          security review. Do not use this portal for immediate life-safety emergencies — call{" "}
          <strong>112</strong>.
        </p>
      </InfoSection>

      <InfoSection heading="3. AI Advisory Disclaimer">
        <p>
          JanMitra AI uses automated language and classification models solely to speed up intake,
          multilingual transcription, and routing suggestions. AI never replaces statutory authority,
          never silently deletes complaints, and never auto-closes sensitive grievances.
        </p>
      </InfoSection>

      <InfoSection heading="4. Official Emblem & Prototype Disclaimer">
        <p>
          JanMitra AI is currently operating as a <strong>HackFusion 4 prototype</strong>. Visual
          references to the Government of India Emblem, Government of Maharashtra Seal, Red Fort
          banner, and leadership portrait slots represent layout placeholders for demonstration and
          do <strong>not</strong> imply official government endorsement. Formal government
          authorisation is required prior to public production deployment.
        </p>
      </InfoSection>
    </PublicPageShell>
  );
}
