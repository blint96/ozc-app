"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Wyniki „na żywo” (REQ-VOTE-006): odświeżanie danych serwera co N sekund. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
