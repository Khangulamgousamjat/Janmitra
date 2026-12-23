import { Suspense } from "react";
import { CitizenAuthCard } from "@/components/auth/CitizenAuthCard";

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" style={{ backgroundColor: "var(--jm-bg-cream)" }} />}>
      <CitizenAuthCard initialTab="register" />
    </Suspense>
  );
}
