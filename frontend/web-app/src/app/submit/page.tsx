"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { GrievanceIntakeWizard } from "@/components/intake/GrievanceIntakeWizard";

function CitizenSubmitInner() {
  const params = useSearchParams();
  const draftId = params?.get("draftId") ?? null;
  return <GrievanceIntakeWizard mode="REGISTERED_CITIZEN" initialDraftId={draftId} />;
}

export default function CitizenSubmitPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" style={{ backgroundColor: "var(--jm-bg-cream)" }} />}>
      <CitizenSubmitInner />
    </Suspense>
  );
}
