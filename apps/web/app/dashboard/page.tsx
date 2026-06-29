"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Legacy route — the dashboard split into /home, /ask, and /timeline in Phase 2. */
export default function LegacyDashboardRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/home");
  }, [router]);
  return null;
}
