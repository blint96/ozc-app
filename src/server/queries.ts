import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { getCurrentUser } from "./auth/current";
import { canViewEvent } from "@/domain/policies";

/** REQ-EVT-003: DRAFT → 404 dla nie-adminów. */
export const getVisibleEvent = cache(async (slug: string) => {
  const event = await db.event.findUnique({ where: { slug } });
  const user = await getCurrentUser();
  if (!event || !canViewEvent(user, event)) notFound();
  return { event, user };
});
