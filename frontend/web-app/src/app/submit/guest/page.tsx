"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { GrievanceIntakeWizard } from "@/components/intake/GrievanceIntakeWizard";

function GuestSubmitInner() {
  const params = useSearchParams();
  const initialQuery = params?.get("q") ?? null;
  return <GrievanceIntakeWizard mode="GUEST" initialQuery={initialQuery} />;
}

export default function GuestSubmitPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" style={{ backgroundColor: "var(--jm-bg-cream)" }} />}>
      <GuestSubmitInner />
    </Suspense>
  );
}
