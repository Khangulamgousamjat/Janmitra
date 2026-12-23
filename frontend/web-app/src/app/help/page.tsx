"use client";

import { InfoSection, PublicPageShell } from "@/components/layout/PublicPageShell";
import { useAppUi } from "@/components/providers/AppUiProvider";

export default function HelpPage() {
  const { locale } = useAppUi();

  const headerCopy =
    locale === "mr"
      ? {
          eyebrow: "मदत केंद्र",
          title: "मदत व वारंवार विचारले जाणारे प्रश्न",
          subtitle:
            "तक्रार नोंदवणे, पुराव्याचे नियम (लॉगिनशिवायही), आणि तक्रार आयडीद्वारे स्थिती तपासण्याबद्दल संपूर्ण माहिती.",
        }
      : locale === "hi"
        ? {
            eyebrow: "सहायता केंद्र",
            title: "सहायता और अक्सर पूछे जाने वाले प्रश्न",
            subtitle:
              "शिकायत दर्ज करने, साक्ष्य अपलोड सीमाओं (बिना लॉगिन भी) और शिकायत आईडी ट्रैकिंग की पूरी जानकारी।",
          }
        : {
            eyebrow: "Help Centre",
            title: "Help & Frequently Asked Questions",
            subtitle:
              "Guidance on submitting a grievance, uploading evidence (including as a Guest with zero login blockage), and tracking progress by Grievance ID.",
          };

  return (
    <PublicPageShell
      eyebrow={headerCopy.eyebrow}
      title={headerCopy.title}
      subtitle={headerCopy.subtitle}
    >
      <InfoSection id="guest-vs-citizen" heading="1. Guest (No Login) vs. Registered Citizen">
        <p>
          Anyone can file a grievance immediately as a <strong>Guest</strong> by providing a valid
          mobile number and email address — no account registration or OTP is required. Guests are
          never blocked from attaching media evidence.
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Guest path:</strong> Immediate filing, full media evidence uploads, unique
            Grievance ID receipt, and tracking for that Grievance ID only.
          </li>
          <li>
            <strong>Registered Citizen path:</strong> Save drafts, view all submitted grievances in
            one dashboard, edit or withdraw within 30 minutes of filing, and download combined PDF
            reports.
          </li>
        </ul>
      </InfoSection>

      <InfoSection id="evidence-limits" heading="2. Evidence Upload Limits (Same for Citizens & Guests)">
        <p>
          Both Registered Citizens and Guests can attach identical evidence limits during submission
          with zero login blockage:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Photos:</strong> Up to <strong>10 images</strong> (<code>JPG</code>,{" "}
            <code>JPEG</code>, <code>PNG</code>)
          </li>
          <li>
            <strong>Videos:</strong> Up to <strong>3 videos</strong> (<code>MP4</code>)
          </li>
          <li>
            <strong>Documents:</strong> Up to <strong>3 documents</strong> (<code>PDF</code>)
          </li>
        </ul>
        <p>
          All uploaded files undergo server-side type verification and malware scanning in private
          object storage. Public links to evidence files are never exposed.
        </p>
      </InfoSection>

      <InfoSection id="tracking" heading="3. Tracking Your Grievance by ID">
        <p>
          Every confirmed submission returns a unique, backend-generated Grievance ID (for example,{" "}
          <code className="tabular-nums">GRV-2026-004512</code>). Enter this ID on the home page
          tracker anytime to view public-safe progress, assigned department, and the SLA target date.
        </p>
        <p>
          For citizen privacy, public tracking requires <strong>no OTP</strong> and intentionally
          does <strong>not</strong> support searching by mobile number.
        </p>
      </InfoSection>

      <InfoSection id="languages" heading="4. Supported Languages & Voice Intake">
        <p>
          You can browse, speak, and type in <strong>English</strong>, <strong>हिंदी (Hindi)</strong>
          , or <strong>मराठी (Marathi)</strong>. Use the language shutter dropdown in the top header
          to switch languages anytime — your preference stays saved on your device.
        </p>
      </InfoSection>

      <InfoSection id="sla" heading="5. AI Review, SLA & Escalation">
        <p>
          AI assists with language transcription, category suggestions, and drafting a structured
          summary. You always review and confirm the final text before submission. Official actions
          are decided by authorised human officers — sensitive cases (women/child safety,
          electrical hazards, threats) are strictly routed to human review and never auto-closed.
        </p>
        <p>
          SLA timers begin on official submission and do not pause during clarification requests.
          Unresolved overdue items automatically escalate to oversight roles.
        </p>
      </InfoSection>

      <InfoSection id="support" heading="6. Support Note (Demo Prototype)">
        <p>
          This build is a HackFusion 4 prototype using synthetic reference records and placeholder
          contact addresses. Do not submit emergency threats or real-world sensitive banking data.
          For emergencies, contact official emergency helplines (112) directly.
        </p>
      </InfoSection>
    </PublicPageShell>
  );
}
