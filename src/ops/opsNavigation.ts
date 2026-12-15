"use client";

import { useMemo } from "react";
import { useRouter as useNextRouter } from "next/navigation";
import { toCrmHref } from "@/ops/OpsLink";

export { useParams, usePathname, useSearchParams } from "next/navigation";

/** next/navigation's useRouter for the screens copied from the CMS admin: push / replace take admin paths. */
export function useRouter() {
  const router = useNextRouter();
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(toCrmHref(href), options),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(toCrmHref(href), options),
      prefetch: (href: string, options?: Parameters<typeof router.prefetch>[1]) => router.prefetch(toCrmHref(href), options),
    }),
    [router],
  );
}
