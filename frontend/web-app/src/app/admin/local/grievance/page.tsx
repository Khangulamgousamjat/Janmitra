"use client";

import { GrievanceDirectoryPage } from "@/components/admin/GrievanceDirectoryPage";

/** Singular alias route (/admin/local/grievance) so typing singular URL never 404s. */
export default function AdminGrievanceSingularIndexPage() {
  return <GrievanceDirectoryPage />;
}
