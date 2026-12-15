"use client";

import { useEffect, useState } from "react";
import { useAuthSession } from "@/lib/auth/session";
import { managersApi, type OpsMe } from "./managersApi";

// Kept per signed-in CRM account, so signing in as someone else in the same tab never shows the last person's.
let cached: { crmId: string; me: OpsMe } | null = null;
let pending: { crmId: string; promise: Promise<OpsMe> } | null = null;

/** Who is signed in (case manager, request verifier or CRM office) — loaded once per sign-in, shared by every screen. */
export function useOpsMe(): OpsMe | null {
  const { session } = useAuthSession();
  const crmId = session?.crmId ?? null;
  const [loaded, setLoaded] = useState<{ crmId: string; me: OpsMe } | null>(cached);
  useEffect(() => {
    if (!crmId || cached?.crmId === crmId) return;
    if (pending?.crmId !== crmId) {
      const promise = managersApi.me().finally(() => {
        if (pending?.promise === promise) pending = null;
      });
      pending = { crmId, promise };
    }
    let alive = true;
    pending.promise
      .then((me) => {
        cached = { crmId, me };
        if (alive) setLoaded(cached);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [crmId]);
  if (!crmId) return null;
  if (loaded?.crmId === crmId) return loaded.me;
  return cached?.crmId === crmId ? cached.me : null;
}
