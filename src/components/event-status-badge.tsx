import { Badge } from "@/components/ui/badge";
import type { EventStatus } from "@prisma/client";

export function EventStatusBadge({ status }: { status: EventStatus }) {
  if (status === "DRAFT") return <Badge variant="yellow">Szkic</Badge>;
  if (status === "PUBLISHED") return <Badge variant="green">Opublikowane</Badge>;
  return <Badge>Archiwum</Badge>;
}
