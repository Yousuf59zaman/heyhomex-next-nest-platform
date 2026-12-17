-- Preserve the source calendar workflow state on each lead while keeping
-- Google event identities unique across the platform.
ALTER TABLE "Lead"
ADD COLUMN "addToCalendar" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "googleEventId" TEXT;

CREATE UNIQUE INDEX "Lead_googleEventId_key" ON "Lead"("googleEventId");
CREATE INDEX "Lead_agentId_scheduledAt_idx" ON "Lead"("agentId", "scheduledAt");
