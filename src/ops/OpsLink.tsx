"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { opsHref } from "@/ops/opsRoutes";

/** An admin path ("/team-messages/flags", "/cases?search=…") → the CRM page; anything else is left as it is. */
export const toCrmHref = (href: string): string => (href.startsWith("/") && !href.startsWith("//") ? opsHref(href) : href);

/**
 * next/link for the screens copied from the CMS admin (app chat, app calls): they link with admin paths,
 * this sends those links to the same screens in the CRM.
 */
export default function OpsLink({ href, ...rest }: ComponentProps<typeof NextLink>) {
  return <NextLink href={typeof href === "string" ? toCrmHref(href) : href} {...rest} />;
}
