-- REQ-CAR-008…014: zgłoszenia aut przez uczestników
CREATE TYPE "CarApproval" AS ENUM ('PENDING', 'APPROVED', 'REVOKED');

ALTER TABLE "Event" ADD COLUMN "carSubmissionsEnabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Car"
  ADD COLUMN "approval" "CarApproval" NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN "submittedById" TEXT,
  ADD COLUMN "approvedAt" TIMESTAMP(3),
  ADD COLUMN "approvedById" TEXT,
  ADD COLUMN "revokeReason" TEXT;

ALTER TABLE "Car" ADD CONSTRAINT "Car_submittedById_fkey"
  FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- REQ-CAR-008: jedno zgłoszenie na uczestnika w wydarzeniu
CREATE UNIQUE INDEX "car_one_submission" ON "Car"("eventId", "submittedById") WHERE "submittedById" IS NOT NULL;
