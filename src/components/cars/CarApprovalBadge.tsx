import { Badge } from "@/components/ui/badge";

/** REQ-CAR-009, REQ-CAR-010: status akceptacji auta. */
export function CarApprovalBadge({ approval }: { approval: "PENDING" | "APPROVED" | "REVOKED" }) {
  if (approval === "PENDING") return <Badge variant="yellow">oczekuje na akceptację</Badge>;
  if (approval === "REVOKED") return <Badge variant="red">akceptacja cofnięta</Badge>;
  return <Badge variant="green">zaakceptowane</Badge>;
}
