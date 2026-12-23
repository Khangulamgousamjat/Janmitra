import { Suspense } from "react";
import { CitizenAuthCard } from "@/components/auth/CitizenAuthCard";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" style={{ backgroundColor: "var(--jm-bg-cream)" }} />}>
      <CitizenAuthCard initialTab="login" />
    </Suspense>
  );
}
