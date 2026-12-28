"use client";

import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { CitizenChatPortal } from "@/components/intake/CitizenChatPortal";

export default function CitizenChatPage() {
  return (
    <PublicPageShell
      eyebrow="Citizen Chat Portal · Voice & Multilingual"
      title="Chat to Submit or Track"
      subtitle="Speak or type naturally in English, Hindi, Marathi, or Hinglish — confirm your structured complaint or paste a Grievance ID to check live status."
    >
      <CitizenChatPortal />
    </PublicPageShell>
  );
}
