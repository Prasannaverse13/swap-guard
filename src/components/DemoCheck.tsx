"use client";
import { useEffect, useState } from "react";
import type { GuardReport } from "@/lib/guard";
import { GuardReportView } from "@/components/Verdict";

/** Public sample check: loads the cached read only demo report. No wallet needed. */
export function DemoCheck() {
  const [r, setR] = useState<GuardReport | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    fetch("/api/demo/check", { cache: "no-store" })
      .then(async (res) => {
        const b = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(b?.error || `Request failed (${res.status})`);
        setR(b.report);
      })
      .catch((e) => setErr(String(e?.message || e)))
      .finally(() => setBusy(false));
  }, []);
  return <GuardReportView r={r} checking={busy} error={err} />;
}
